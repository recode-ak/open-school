import type { Timestamp } from 'dmg-core';
import type { StreamState } from './stream.state';
import type {
  StreamMark,
  StreamPolis,
  StreamRecordRead,
  StreamRecordState,
} from './stream-record.types';

/**
 * Поток из двух половин: школьной (`StreamRecordState`) и своего полиса. Пока
 * стоит «начато», сделанное им в polis не учитывается: поток виден таким, каким
 * был до действия.
 *
 * @see ./stream-record.test.ts
 */
export class StreamRecord {
  constructor(
    private readonly record: StreamRecordState,
    private readonly polis: StreamPolis | undefined,
  ) {}

  /** Школьная половина состояния — её пишет репозиторий. */
  static half(state: StreamState): StreamRecordState {
    const {
      status,
      mentorId: _mentor,
      launchedBy: _launched,
      completedBy: _completed,
      ...own
    } = state;
    return { ...own, ...(status === 'archived' && { archived: true }) };
  }

  /** Отметка потока — по полям школы. */
  static mark({
    uuid,
    schoolId,
    title,
    version,
    begun,
  }: Omit<StreamMark, 'calledAt'> & Pick<StreamState, 'begun'>): StreamMark {
    return {
      uuid,
      schoolId,
      title,
      version,
      ...(begun && { calledAt: begun.calledAt }),
    };
  }

  read(): StreamRecordRead {
    const { archived: _, ...own } = this.record;
    const mentorId = this.mentorId();
    if (mentorId === undefined) return { problem: 'no_polis' };
    const state = { ...own, mentorId, status: this.status() };
    const completedAt = this.closedInPolis();
    return completedAt === undefined
      ? { state }
      : { state: { ...state, completedAt }, problem: 'closed_in_polis' };
  }

  /** Полиса нового потока ещё может не быть: его ведёт тот, кто создаёт. */
  private mentorId(): string | undefined {
    const { begun } = this.record;
    if (begun?.action === 'create') return begun.by;
    return this.polis?.leader.personId;
  }

  /** Когда закрыли в самом polis; `undefined` — открыт или закрывала школа. */
  private closedInPolis(): Timestamp | undefined {
    const { completedAt, archived, begun } = this.record;
    const isOwn = completedAt !== undefined || archived || begun;
    return isOwn ? undefined : this.polis?.closed?.at;
  }

  /** Статус — по первому, что подошло. */
  private status(): StreamState['status'] {
    const { archived, begun } = this.record;
    if (archived) return 'archived';
    switch (begun?.action) {
      case 'create':
      case 'activate':
        return 'enrollment';
      case 'complete':
        return 'active';
    }
    if (this.polis?.closed !== undefined) return 'completed';
    return this.polis?.enrollmentOpen ? 'enrollment' : 'active';
  }
}
