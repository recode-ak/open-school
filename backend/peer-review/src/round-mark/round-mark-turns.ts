import type { TaskTurns } from '@o-scl/domain/projects/contract';
import type { DomainError, Result } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';

/** Имя очереди: одна на все круги — пишут отметки редко и быстро. */
export const REVIEW_ROUND_TURN = 'review.round';

/**
 * Отметку о круге меняют по одному: прочли, изменили и записали — и только потом
 * следующий. Иначе из двух, кто действует в круге разом, второму был бы отказ
 * версии, хотя в polis его слово уже стоит, и сообщение о нём пропало бы.
 *
 * @see ./round-telling.test.ts
 * @see ./uc/revise-review.uc.test.ts
 */
export class RoundMarkTurns {
  constructor(private readonly turns: TaskTurns) {}

  /** `task` читает отметку сам, уже в очереди, и отдаёт её `uow`; пишем здесь же. */
  take<T>(
    uow: UnitOfWork,
    task: () => Promise<Result<T, DomainError>>,
  ): Promise<Result<T, DomainError>> {
    return this.turns.run(REVIEW_ROUND_TURN, async () => {
      const done = await task();
      if (!done.ok) return done;
      const stored = await uow.commit();
      return stored.ok ? done : stored;
    });
  }
}
