import {
  GetTaskUcDef,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import { EventReactionDef } from 'dmg-core';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskMarkEvents } from '../task-mark.events';

/** Задача школы закрыта по сроку — сказать каждому, кого она ждала. */
export const TellExpiredTaskErDef = EventReactionDef.define({
  name: 'tellExpiredTask',
  label: 'Сказать, что срок задачи вышел',
  description:
    'На весть polis «задача закрыта» с исходом expired перечитывает задачу и сообщает каждому, кого она ждала. Другой исход, чужой вид и повтор вести ничего не меняют.',
  on: [TaskNoticeEvents.settled],
  touches: [TaskMarkArDef],
  calls: [GetTaskUcDef],
  emits: [TaskMarkEvents.expired],
});
