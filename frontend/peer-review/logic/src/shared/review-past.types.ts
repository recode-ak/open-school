import type { ReviewHistoryScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';

/** Один текст «Прежнего текста». */
export type PastEntry = NonNullable<
  DataOf<typeof ReviewHistoryScreenDef>['entry']
>;
