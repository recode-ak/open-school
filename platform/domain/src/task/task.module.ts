import { ModuleDef } from 'dmg-core';
import { RemindTasksJobDef } from './task/job/remind-tasks.job';
import { TaskArDef } from './task/task.ar';
import { CloseTasksUcDef } from './task/uc/close-tasks.uc';
import { ListMyTasksUcDef } from './task/uc/list-my-tasks.uc';
import { OpenTasksUcDef } from './task/uc/open-tasks.uc';
import { SyncTasksUcDef } from './task/uc/sync-tasks.uc';
// gen:defs:imports

/**
 * Паспорт модуля задач: задачи, которые ждут исполнителя. Модуль нейтрален к
 * видам — открывают и закрывают задачи модули-владельцы командами из своих
 * реакций; карточку вида собирает UI. Новая задача, открытая не тихо, —
 * событие «задача открыта» (`TaskEvents.opened`).
 */
export const TaskModuleDef = ModuleDef.define({
  name: 'task',
  label: 'Задачи',
  description:
    'Мои задачи: задачи других модулей, которые ждут решения исполнителя, — открытие, закрытие и список своих открытых.',
  dependsOn: [],
  aggregates: [
    TaskArDef,
    // gen:defs:aggregates
  ],
  useCases: [
    OpenTasksUcDef,
    CloseTasksUcDef,
    ListMyTasksUcDef,
    SyncTasksUcDef,
    // gen:defs:useCases
  ],
  reactions: [
    // gen:defs:reactions
  ],
  jobs: [
    RemindTasksJobDef,
    // gen:defs:jobs
  ],
});
