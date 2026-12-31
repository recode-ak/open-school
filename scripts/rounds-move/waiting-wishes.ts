import type { WishRepo } from '@o-scl/be-wish';
import { CourseRoundDqs } from '@o-scl/domain/wish/contract';
import type { MovedFile, MovedRound } from './rounds-move.types';

/**
 * Желания, которые ждут анкету, а прежняя уже кончилась: их решит первая же
 * сверка новой версии (`syncCourseRounds`), и о законченной узнает ментор.
 *
 * @see ../rounds-move-school.test.ts
 */
export class WaitingWishes {
  constructor(private readonly wishes: WishRepo) {}

  /** Чем кончились их анкеты — порознь. Только читает. */
  async ended({
    rounds,
  }: MovedFile): Promise<{ finished: number; abandoned: number }> {
    const done = { finished: 0, abandoned: 0 };
    for (const wish of await this.wishes.findAllByKind('course')) {
      const need = wish.unrecordedRound();
      if (!need) continue;
      const mine = rounds.flatMap((round) => {
        const course = WaitingWishes.courseOf(round);
        const personId = round.asked[0]?.personId;
        return course.isCourseWish() &&
          personId === need.personId &&
          round.occasion.key === need.courseId
          ? [{ end: course.end(), at: round.closed?.at }]
          : [];
      });
      // Анкета ещё идёт — желание ждёт её
      if (mine.some(({ at }) => at === undefined)) continue;
      const [last] = mine
        .filter(({ at = 0 }) => at >= need.since)
        .toSorted((a, b) => (b.at ?? 0) - (a.at ?? 0));
      if (last?.end) done[last.end]++;
    }
    return done;
  }

  private static courseOf({ roundId, app, occasion, closed }: MovedRound) {
    return new CourseRoundDqs({
      ...{ roundId, app, occasion },
      ...(closed && { closed }),
    });
  }
}
