import { CloseTasksUcDef, OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StreamEvents } from '../stream.events';

/**
 * Старт перенесён — задача «пора запустить» сверяется по новому старту
 * (`StreamAr.isStartDue`): пора — открыто тихо (дату правил человек сам),
 * не пора — закрыто как отменённое; в новый день старта его громко откроет
 * задание.
 */
export const SyncStartDueTaskErDef = EventReactionDef.define({
  name: 'syncStartDueTask',
  label: 'Сверить задачу «пора запустить» по новому старту',
  description:
    'Когда в наборе сменилась дата старта: по новому старту уже пора — задача «пора запустить» остаётся или открывается без сообщения; ещё не пора — закрывается, а в новый день старта придёт снова.',
  on: [StreamEvents.startRescheduled],
  touches: [],
  calls: [OpenTasksUcDef, CloseTasksUcDef],
  emits: [],
});
