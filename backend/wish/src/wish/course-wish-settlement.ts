import { type CourseRoundOutcome, WishSelectionDqs } from '@o-scl/domain/wish';
import {
  CoreErrors,
  type ErrorOf,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { WishRepo } from './wish.repo';

/**
 * Конец анкеты → желание, которое её ждёт: одно правило у «Готово», «Прервать»,
 * вести и сверки. Не ждёт никто — повтор или прошлая попытка: успех без записи.
 */
export class CourseWishSettlement {
  constructor(private readonly wishes: WishRepo) {}

  async settle(
    outcome: CourseRoundOutcome,
    at: Timestamp,
    uow: UnitOfWork,
  ): Promise<Result<void, ErrorOf<typeof CoreErrors.SERVER_INTERNAL>>> {
    const { personId, courseId } = outcome;
    const target = { kind: 'course', courseId } as const;
    const wish = new WishSelectionDqs(
      await this.wishes.findAllByUserAndTarget(personId, target),
    ).awaiting(outcome);
    if (!wish) return ok();
    // Ждущее желание решается всегда: отказ — дефект, а не случай для человека
    if (!wish.settle(outcome, at).ok) return CoreErrors.SERVER_INTERNAL.err();
    uow.register(wish, this.wishes);
    return ok();
  }
}
