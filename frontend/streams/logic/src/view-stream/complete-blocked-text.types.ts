import type { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import type { OutputOf } from 'dmg-core';

/**
 * Кто мешает завершить поток — форма `completionBlockers` ответа `getStream`
 * (выведена из контракта): без итога (`userId`) и число ждущих заявок. Ту же
 * форму собирает карточка из отказа `STUDENTS_IN_PROGRESS`.
 */
export type CompletionBlockers = NonNullable<
  OutputOf<typeof GetStreamUcDef>['completionBlockers']
>;
