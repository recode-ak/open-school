import {
  GetTaskUcDef,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import { EventReactionDef } from 'dmg-core';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskMarkEvents } from '../task-mark.events';

/** Polis позвал человека в задачу школы — сказать ему, один раз. */
export const TellNewTaskErDef = EventReactionDef.define({
  name: 'tellNewTask',
  label: 'Сказать о новой задаче',
  description:
    'На весть polis «задача досталась человеку» перечитывает задачу; открыта и ждёт его — ставит отметку и сообщает о новой задаче. Чужой вид, дело, которое человек начал сам, закрытая задача и повтор вести ничего не меняют.',
  on: [TaskNoticeEvents.opened],
  touches: [TaskMarkArDef],
  calls: [GetTaskUcDef],
  emits: [TaskMarkEvents.opened],
});
