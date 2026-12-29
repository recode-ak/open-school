import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { ModuleDef } from 'dmg-core';
import { TellExpiredTaskErDef } from './task-mark/er/tell-expired-task.er';
import { TellNewTaskErDef } from './task-mark/er/tell-new-task.er';
import { RemindTasksJobDef } from './task-mark/job/remind-tasks.job';
import { TaskMarkArDef } from './task-mark/task-mark.ar';
import { ListMyTasksUcDef } from './task-mark/uc/list-my-tasks.uc';
// gen:defs:imports

/**
 * Паспорт модуля задач: задачи школы, которые ждут человека. Сами задачи — в
 * polis, пишут их модули-владельцы; здесь список «На мне», утренняя сводка и
 * отметки о том, что человеку уже сказано. Карточку вида собирает UI.
 */
export const TaskModuleDef = ModuleDef.define({
  name: 'task',
  label: 'Задачи',
  description:
    'На мне: задачи школы в polis, которые ждут человека, — список, утренняя сводка и отметки о сказанном.',
  dependsOn: [ProjectsModuleDef],
  aggregates: [
    TaskMarkArDef,
    // gen:defs:aggregates
  ],
  useCases: [
    ListMyTasksUcDef,
    // gen:defs:useCases
  ],
  reactions: [
    TellNewTaskErDef,
    TellExpiredTaskErDef,
    // gen:defs:reactions
  ],
  jobs: [
    RemindTasksJobDef,
    // gen:defs:jobs
  ],
});
