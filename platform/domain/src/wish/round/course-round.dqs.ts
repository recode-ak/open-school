import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { COURSE_ROUND_OCCASION } from './course-round.const';
import type {
  CourseRoundEnd,
  CourseRoundOutcome,
  CourseRoundRef,
  CourseRoundView,
} from './course-round.types';

/**
 * DQS: круг из polis → анкета желающего: наша ли, чья и чем кончилась. Только
 * читает. Ответов не берёт.
 *
 * @see ./course-round.dqs.test.ts
 */
export class CourseRoundDqs {
  constructor(private readonly round: CourseRoundView) {}

  /** Круг открыла школа, и повод — желание на курс. */
  isCourseWish(): boolean {
    const { app, occasion } = this.round;
    return app === SCHOOL_APP && occasion.kind === COURSE_ROUND_OCCASION.kind;
  }

  isClosed(): boolean {
    return this.round.closed !== undefined;
  }

  /** Кончил человек, прервала школа; срока у круга нет. Открыт — `undefined`. */
  end(): CourseRoundEnd | undefined {
    switch (this.round.closed?.by) {
      case 'all':
        return 'finished';
      case 'app':
        return 'abandoned';
      default:
        return undefined;
    }
  }

  /** По чему ищут желание этого круга. */
  refOf(personId: string): CourseRoundRef {
    const { roundId, occasion, closed } = this.round;
    return { roundId, personId, courseId: occasion.key, closedAt: closed?.at };
  }

  /** Что сказать желанию; круг не наш или не кончился — нечего. */
  outcome(): CourseRoundOutcome | undefined {
    const end = this.end();
    // Кого спросили, polis говорит только о закрытом круге
    const personId = this.round.answers?.[0]?.personId;
    if (!this.isCourseWish() || !end || !personId) return undefined;
    return { ...this.refOf(personId), end };
  }
}
