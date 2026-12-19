import { TaskEvents } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentArDef } from '../student.ar';
import { StudentEvents } from '../student.events';

/**
 * Весть ждущему: модуль задач напомнил ментору о деле записи — заявке в
 * поток, просьбе вернуться или итоге (`task.task.reminded`, виды
 * `stream.enrollmentRequest`, `stream.returnRequest`, `stream.outcomeDue`).
 * Ждёт ли запись ещё и сколько — решает `StudentAr.noticeWait`; ждёт —
 * событие `waitNoticed`, нет — ничего. Дела других видов реакция не трогает.
 */
export const NoticeWaitingErDef = EventReactionDef.define({
  name: 'noticeWaiting',
  label: 'Сказать ждущему, что ментору напомнили',
  description:
    'Когда утренняя сводка напомнила ментору о заявке в поток, просьбе вернуться или итоге, а запись всё ещё ждёт решения, ждущему уходит весть: дело не забыто, ментору напомнили, сколько дней ждёт.',
  on: [TaskEvents.reminded],
  touches: [StudentArDef],
  emits: [StudentEvents.waitNoticed],
});
