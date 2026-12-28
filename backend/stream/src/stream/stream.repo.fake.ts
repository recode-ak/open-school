import { StreamAr, StreamArDef, type StreamState } from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { Lock } from 'dmg-core/app';
import { MemoryRepo } from 'dmg-core/testing';
import type { StreamFilter, StreamRepo } from './stream.repo';

/**
 * Фейк порта `StreamRepo` для тестов UC: запись — память базы, `findById` —
 * по uuid из памяти, `findAll` — `where` по ключам снимка, выборки тем —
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

  findById = async (uuid: string) => this.restored(uuid);
  findByIds = async (ids: readonly string[]) =>
    ids.flatMap((id: string) => {
      const stream = this.restored(id);
      return stream === undefined ? [] : [stream];
    });
  findAll = async (filter: StreamFilter = {}): Promise<StreamAr[]> =>
    this.where(
      (s) =>
        (!filter.status || s.status === filter.status) &&
        (!filter.mentorId || s.mentorId === filter.mentorId) &&
        (!filter.schoolId || s.schoolId === filter.schoolId),
    );

  /** Срок темы — вопрос Ar (`isTopicDue`), не поля снимка. */
  findTopicsDue = async (at: Timestamp): Promise<StreamAr[]> =>
    this.where(() => true).filter((stream) => stream.isTopicDue(at));

  /** Пора ли напомнить — вопрос Ar (`isTopicAnnounceDue`). */
  findTopicsToAnnounce = async (at: Timestamp): Promise<StreamAr[]> =>
    this.where(() => true).filter((stream) => stream.isTopicAnnounceDue(at));
}
