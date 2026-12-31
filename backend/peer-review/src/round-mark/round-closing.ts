import {
  type CloseRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import {
  type DomainError,
  type InputOf,
  type OutputOf,
  ok,
  type Result,
} from 'dmg-core';

/** Что вышло: закрыт сейчас; кончился раньше; такого круга в polis нет. */
export type RoundClosingResult = 'closed' | 'over' | 'none';

/** Причину видят в polis все, кого круг спрашивал. */
const REASON = 'Студент вернулся к учёбе';

/**
 * Закрыть круг «ушёл» того, кто вернулся: спрашивать больше не о чем, а
 * написанное остаётся. Задачи людей снимает сам polis. Повтор безопасен. Не
 * операция: его зовут и реакция, и задание, а реакция операций своего модуля не
 * зовёт (MAN-05).
 *
 * @see ./round-closing.test.ts
 */
export class RoundClosing {
  constructor(
    private readonly closeRound: (
      input: InputOf<typeof CloseRoundUcDef>,
    ) => Promise<Result<OutputOf<typeof CloseRoundUcDef>, DomainError>>,
  ) {}

  async close(
    roundId: string,
  ): Promise<Result<RoundClosingResult, DomainError>> {
    const res = await this.closeRound({ roundId, reason: REASON });
    if (res.ok) return ok(res.value.closed ? 'closed' : 'over');
    return res.error.code === RoundErrors.NOT_FOUND.code ? ok('none') : res;
  }
}
