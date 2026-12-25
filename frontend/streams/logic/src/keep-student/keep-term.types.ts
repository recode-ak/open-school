import type { GetStudentIdleUcDef } from '@o-scl/domain/stream/contract';
import type { KeepTermScreenDef } from '@o-scl/ui';
import type { OutputOf } from 'dmg-core';
import type { DataOf } from 'dmg-ui';

/** Ответ чтения простоя записи (`getStudentIdle`). */
export type IdleAnswer = OutputOf<typeof GetStudentIdleUcDef>;

/** Состояние задачи на экране «⏰ Напомнить позже». */
export type KeepState = DataOf<typeof KeepTermScreenDef>['state'];
