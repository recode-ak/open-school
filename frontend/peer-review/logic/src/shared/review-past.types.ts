import type { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { ReviewHistoryScreenDef } from '@o-scl/ui';
import type { OutputOf } from 'dmg-core';
import type { DataOf } from 'dmg-ui';

export type WholeRound = OutputOf<typeof GetRoundUcDef>;

/** Один текст «Прежнего текста». */
export type PastEntry = NonNullable<
  DataOf<typeof ReviewHistoryScreenDef>['entry']
>;
