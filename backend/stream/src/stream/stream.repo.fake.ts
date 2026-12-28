import {
  StreamAr,
  StreamArDef,
  type StreamMark,
  StreamRecord,
  type StreamState,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { Lock } from 'dmg-core/app';
import { MemoryRepo } from 'dmg-core/testing';
import type { StreamFilter, StreamRepo } from './stream.repo';

/**
 * Фейк порта `StreamRepo` для тестов UC: запись — память базы, выборки —
 * `where` по ключам снимка, выборки тем —
 * вопросы Ar (`isTopicDue`, `isTopicAnnounceDue`), как у `StreamJsonRepo`
 * (сверяет `RepoContract`, D-128). Тест вправе присвоить ответ полем —
 * присваивание заменяет реализованную выборку.
 */
export class StreamRepoFake
  extends MemoryRepo<StreamAr, StreamState>
  implements StreamRepo
{
  private readonly turn = new Lock();

  constructor() {
    super(StreamArDef, StreamAr.restore);
  }

  exclusive = <T>(task: () => Promise<T>): Promise<T> => this.turn.run(task);

  findById = async (uuid: string) => this.select((s) => s.uuid === uuid)[0];
  findByIds = async (ids: readonly string[]) =>
    ids.flatMap((id: string) => this.select((s) => s.uuid === id));
  findAll = async (filter: StreamFilter = {}): Promise<StreamAr[]> =>
    this.select(
      (s) =>
        (!filter.status || s.status === filter.status) &&
        (!filter.mentorId || s.mentorId === filter.mentorId) &&
        (!filter.schoolId || s.schoolId === filter.schoolId),
    );

  /** Срок темы — вопрос Ar (`isTopicDue`), не поля снимка. */
  findTopicsDue = async (at: Timestamp): Promise<StreamAr[]> =>
    this.select(() => true).filter((stream) => stream.isTopicDue(at));

  /** Пора ли напомнить — вопрос Ar (`isTopicAnnounceDue`). */
  findTopicsToAnnounce = async (at: Timestamp): Promise<StreamAr[]> =>
    this.select(() => true).filter((stream) => stream.isTopicAnnounceDue(at));

  findBegun = async (): Promise<StreamAr[]> =>
    this.kept().filter((stream) => stream.begun() !== undefined);

  marks = async (): Promise<StreamMark[]> =>
    this.kept().map((stream) => {
      const { schoolId, title } = stream.view();
      const { uuid, version } = stream;
      const begun = stream.begun();
      return StreamRecord.mark({ uuid, schoolId, title, version, begun });
    });

  private select(predicate: (snapshot: StreamState) => boolean): StreamAr[] {
    return this.where(predicate).filter((stream) => !stream.isUnconfirmed());
  }

  /** Отвергнутый новый поток настоящий репозиторий убирает. */
  private kept(): StreamAr[] {
    return this.where(() => true).filter((stream) => !stream.isVoid());
  }
}
