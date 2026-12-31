import type { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';

/** Круг, к которому что-то дописали. */
export type SequelRound = {
  readonly round: OutputOf<typeof GetRoundUcDef>;
  /** Школа говорит о нём сама; нет — перенесён, и люди о нём уже знают. */
  readonly isOwn: boolean;
};
