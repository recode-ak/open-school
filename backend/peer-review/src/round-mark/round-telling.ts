import {
  type ExpiryHours,
  type OwnRounds,
  RoundMarkAr,
  ToldInRoundDqs,
} from '@o-scl/domain/peer-review';
import type { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  type DomainError,
  type InputOf,
  type OutputOf,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { RoundMarkRepo } from './round-mark.repo';
import type { RoundMarkTurns } from './round-mark-turns';

/** Чем пользуется тот, кто зовёт: его вызов polis, отметки, правила модуля. */
type Port = {
  getRound(
    input: InputOf<typeof GetRoundUcDef>,
  ): Promise<Result<OutputOf<typeof GetRoundUcDef>, DomainError>>;
  readonly marks: RoundMarkRepo;
  readonly turns: RoundMarkTurns;
  readonly rounds: OwnRounds;
  readonly hours: ExpiryHours;
  now(): Timestamp;
};

/**
 * Сказать о закрытом круге тем, о ком в нём написали, и тем, кто не успел с
 * «Готово», — один раз и только днём.
 * Ночью ставит отметку без «сказано»: по ней утром скажет `tellNightRounds`.
 * Открытый и чужой круг пропускает. Всё — в очереди отметок, и чтение круга тоже:
 * написали в нём, пока мы читали, — о новом скажет тот, кто ждёт за нами. Не операция: зовут и реакция, и задание, а
 * операций своего модуля они не зовут (MAN-05).
 *
 * @see ./er/tell-round.er.test.ts
 * @see ./job/tell-night-rounds.job.test.ts
 * @see ./job/tell-missed-rounds.job.test.ts
 * @see ./round-telling.test.ts — весть и сверка разом
 */
export class RoundTelling {
  constructor(private readonly port: Port) {}

  /** Сказано ли сейчас. */
  tell(
    roundId: string,
    uow: UnitOfWork,
  ): Promise<Result<boolean, DomainError>> {
    return this.port.turns.take(uow, () => this.tellNow(roundId, uow));
  }

  private async tellNow(
    roundId: string,
    uow: UnitOfWork,
  ): Promise<Result<boolean, DomainError>> {
    const { marks, rounds, hours } = this.port;
    const round = await this.port.getRound({ roundId });
    if (!round.ok) return round;
    const view = new ToldInRoundDqs(round.value);
    if (!rounds.has(round.value) || !view.isClosed()) return ok(false);

    // После ответа polis: ждали его, может быть, до ночи
    const at = this.port.now();
    const known = await marks.findById(roundId);
    const mark = known ? ok(known) : RoundMarkAr.create(roundId, at);
    if (!mark.ok) return mark;
    if (!hours.has(at)) {
      if (!known) uow.register(mark.value, marks);
      return ok(false);
    }
    const told = mark.value.tell(
      { told: view.told(), missed: view.missed() },
      at,
    );
    if (!told.ok) return told;
    if (told.value === 'told') uow.register(mark.value, marks);
    return ok(told.value === 'told');
  }
}
