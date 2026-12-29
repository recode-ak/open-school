import type { ReadonlyAr } from 'dmg-core';
import { GroupBasesDqs } from './group-bases.dqs';
import type { StreamAr } from './stream/stream.ar';
import type { TopicLeaverCandidate } from './stream-topic-leavers.types';
import { STUDENT_GROUP_KEY } from './student-group.const';
import type { GroupMemberTarget } from './student-group.types';

/**
 * DQS «выпускники потока, которые теряют основание из-за удаления темы»:
 * исключение — если темы уже нет (`toExclude`), предупреждение — и при живой
 * теме, и без неё (`toWarn`): выпускнику без основания «Что дальше?» иначе не
 * откроется. Набор «тема удалена» = факты кандидата ∪ {поток}: удалённая тема
 * этого потока снимает основание `graduate` у всех его выпускников. У кого
 * основания не было и при живой теме, тот уже выведен: ни предупреждения, ни
 * второго исключения. Основания решает `GroupBasesDqs`; порядок ответа —
 * порядок кандидатов.
 *
 * @see stream-topic-leavers.dqs.test.ts — ветки предупреждения и исключения
 */
export class StreamTopicLeaversDqs {
  constructor(
    private readonly stream: ReadonlyAr<StreamAr> | undefined,
    private readonly candidates: readonly TopicLeaverCandidate[],
  ) {}

  /** Цели исключения из группы студентов; тема жива или потока нет — пусто. */
  toExclude(): GroupMemberTarget[] {
    if (this.stream?.isTopicRemoved() !== true) return [];
    return this.losers(this.stream.uuid).map((one) => ({
      community: STUDENT_GROUP_KEY,
      person: one.userId,
    }));
  }

  /** Кого предупредить до удаления темы — кто потеряет с ней основание. */
  toWarn(): string[] {
    if (this.stream === undefined) return [];
    return this.losers(this.stream.uuid).map((one) => one.userId);
  }

  /** Кандидаты, у которых основание держится только темой этого потока. */
  private losers(streamId: string): TopicLeaverCandidate[] {
    return this.candidates.filter(({ records, facts }) => {
      const removed = new Set(facts.removedTopicStreamIds).add(streamId);
      const others = new Set(removed);
      others.delete(streamId);
      const holds = (removedTopicStreamIds: ReadonlySet<string>) =>
        new GroupBasesDqs(records, {
          ...facts,
          removedTopicStreamIds,
        }).hasBasis();
      return holds(others) && !holds(removed);
    });
  }
}
