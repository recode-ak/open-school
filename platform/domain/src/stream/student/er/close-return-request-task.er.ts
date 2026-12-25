import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../student.events';

/**
 * Просьба вернуться решена — задача уходит, где бы её ни решили: принята в
 * задаче или на экране просьбы, человека вернули кнопкой карточки студента
 * (просьба снята), отклонена. `reinstated` без просьбы закрывает пустое —
 * модуль задач это сносит.
 */
export const CloseReturnRequestTaskErDef = EventReactionDef.define({
  name: 'closeReturnRequestTask',
  label: 'Закрыть задачу по просьбе вернуться',
  description:
    'Когда человека вернули в поток или его просьбу вернуться отклонили, задача по просьбе закрывается у ментора с исходом «решено».',
  on: [StudentEvents.reinstated, StudentEvents.returnDeclined],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
