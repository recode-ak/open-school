import type { Timestamp } from 'dmg-core';
import {
  COURSE_ROUND_OCCASION,
  COURSE_ROUND_ORPHAN_AFTER_MS,
} from './course-round.const';
import type { OpenCourseRound, RoundInProgress } from './course-round.types';

/**
 * DQS: ход открытых кругов школы (`listRoundProgress`) → анкеты желающих среди
 * них. Только читает. Спрошен в таком круге один человек.
 *
 * @see ./open-course-rounds.dqs.test.ts
 */
export class OpenCourseRoundsDqs {
  private readonly rounds: readonly OpenCourseRound[];

  constructor(
    items: readonly RoundInProgress[],
    /** Когда прежние анкеты перенесли в polis; нет — не переносили. */
    private readonly movedAt?: Timestamp,
  ) {
    this.rounds = items.flatMap(OpenCourseRoundsDqs.roundsOf);
  }

  /** Открытая анкета человека на курс, и перенесённая тоже. */
  of(personId: string, courseId: string): OpenCourseRound | undefined {
    return this.rounds.find(
      (it) => it.personId === personId && it.courseId === courseId,
    );
  }

  has(roundId: string): boolean {
    return this.rounds.some((it) => it.roundId === roundId);
  }

  /** Открытые уже в polis: о перенесённых задания молчат. */
  own(): readonly OpenCourseRound[] {
    const { movedAt = Number.NEGATIVE_INFINITY } = this;
    return this.rounds.filter(({ openedAt }) => openedAt >= movedAt);
  }

  /** Свои, которым час и больше: желание к ним уже записалось бы. */
  olderThanHour(at: Timestamp): readonly OpenCourseRound[] {
    const before = at - COURSE_ROUND_ORPHAN_AFTER_MS;
    return this.own().filter(({ openedAt }) => openedAt <= before);
  }

  private static roundsOf(round: RoundInProgress): OpenCourseRound[] {
    const { roundId, occasion, openedAt, asked } = round;
    if (occasion.kind !== COURSE_ROUND_OCCASION.kind) return [];
    return asked.map(({ askedId, personId, left, lastSavedAt }) => ({
      ...{ roundId, askedId, personId, courseId: occasion.key },
      ...{ left, openedAt, idleSince: lastSavedAt ?? openedAt },
    }));
  }
}
