import {
  TaskMarkAr,
  type TaskMarkState,
  WaitingTask,
} from '@o-scl/domain/task';
import { expectOk, RepoContract, testUuid } from 'dmg-core/testing';
import type { TaskMarkRepo } from '../task-mark/task-mark.repo';
import { TaskMarkRepoFake } from '../task-mark/task-mark.repo.fake';
import { TaskMarkJsonRepo } from './task-mark.json-repo';

// Выборки отметок: у задачи и человека отметка одна, а о задаче их столько,
// скольких она звала.

const KIND = 'stream.groupJoinRequest';
const ME = testUuid(50);
const OTHER = testUuid(51);
const TASK = testUuid(70);
const OTHER_TASK = testUuid(71);
const T0 = Date.UTC(2026, 11, 8, 9);
const [U1, U2, U3] = [testUuid(1), testUuid(2), testUuid(3)];

const row = (
  uuid: string,
  taskId: string,
  personId: string,
): TaskMarkState => ({
  uuid,
  taskId,
  personId,
  kind: KIND,
  key: 'case-1',
  createdAt: T0,
  updatedAt: T0,
  version: 0,
});

const rows = [row(U1, TASK, ME), row(U2, TASK, OTHER), row(U3, OTHER_TASK, ME)];

new RepoContract<TaskMarkAr, TaskMarkState, TaskMarkRepo>({
  name: 'TaskMarkJsonRepo',
  real: (path) => new TaskMarkJsonRepo(path),
  fake: () => new TaskMarkRepoFake(),
  sample: (uuid) => {
    const [task] = WaitingTask.own(
      [
        {
          taskId: TASK,
          app: {
            name: 'open-school',
            kind: KIND,
            key: 'k',
            refs: {},
            since: T0,
          },
        },
      ],
      [KIND],
    ) as [WaitingTask];
    return expectOk(TaskMarkAr.create({ uuid, task, personId: ME }, T0));
  },
  restore: TaskMarkAr.restore,
  queries: [
    {
      name: 'findOne',
      rows,
      ask: async (repo) => {
        const found = await repo.findOne(TASK, ME);
        return found ? [found] : [];
      },
      expect: [U1],
      order: 'any',
    },
    {
      name: 'findByPerson',
      rows,
      ask: (repo) => repo.findByPerson(ME),
      expect: [U1, U3],
      order: 'any',
    },
    {
      name: 'findByTasks',
      rows,
      ask: (repo) => repo.findByTasks([TASK]),
      expect: [U1, U2],
      order: 'any',
    },
  ],
}).describe();
