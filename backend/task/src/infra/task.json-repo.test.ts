import { TaskAr, type TaskState } from '@o-scl/domain/task';
import { expectOk, RepoContract, testUuid } from 'dmg-core/testing';
import type { TaskRepo } from '../task/task.repo';
import { TaskRepoFake } from '../task/task.repo.fake';
import { TaskJsonRepo } from './task.json-repo';

// Выборки задач — по ключам записи и вопросам `TaskAr.isOpen`,
// `TaskAr.isExpired` (D-87): закрытая задача в «открытые» не попадает,
// поэтому повторная заявка после отказа заводит новую задачу, а не оживляет
// закрытую (Р-2). Выборки «все задачи» исполнителя и задачи — и закрытые:
// по ним сводка считает паузу и «первое напоминание».

const KIND = 'stream.groupJoinRequest';
const OTHER_KIND = 'stream.groupOutsider';
const KEY = 'participant-1';
const OTHER_KEY = 'participant-2';
const EXECUTOR = testUuid(50);
const STRANGER = testUuid(51);
const T0 = Date.UTC(2026, 11, 8, 9);
const U1 = testUuid(1);
const U2 = testUuid(2);
const U3 = testUuid(3);
const U4 = testUuid(4);
const U5 = testUuid(5);

const row = (uuid: string, extra: Partial<TaskState> = {}): TaskState => ({
  uuid,
  kind: KIND,
  key: KEY,
  refs: { participantId: KEY },
  executorId: EXECUTOR,
  status: 'open',
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

const closed = { status: 'closed', outcome: 'done', closedAt: T0 } as const;

new RepoContract<TaskAr, TaskState, TaskRepo>({
  name: 'TaskJsonRepo',
  real: (path) => new TaskJsonRepo(path),
  fake: () => new TaskRepoFake(),
  sample: (uuid) =>
    expectOk(
      TaskAr.create(
        {
          uuid,
          kind: KIND,
          key: KEY,
          refs: {},
          executorId: EXECUTOR,
          announce: false,
        },
        T0,
      ),
    ),
  restore: TaskAr.restore,
  queries: [
    {
      name: 'findOpenByKey',
      rows: [
        row(U1),
        row(U2, { executorId: STRANGER }),
        row(U3, closed),
        row(U4, { kind: OTHER_KIND }),
        row(U5, { key: OTHER_KEY }),
      ],
      ask: (repo) => repo.findOpenByKey(KIND, KEY),
      expect: [U1, U2],
      order: 'any',
    },
    {
      name: 'findOpenByKind',
      rows: [
        row(U1),
        row(U2, { executorId: STRANGER, key: OTHER_KEY }),
        row(U3, closed),
        row(U4, { kind: OTHER_KIND }),
      ],
      ask: (repo) => repo.findOpenByKind(KIND),
      expect: [U1, U2],
      order: 'any',
    },
    {
      name: 'findOpen',
      rows: [row(U1), row(U2, { executorId: STRANGER }), row(U3, closed)],
      ask: (repo) => repo.findOpen(),
      expect: [U1, U2],
      order: 'any',
    },
    {
      name: 'findOpenExpired',
      rows: [
        row(U1, { expiresAt: T0 }),
        row(U2, { expiresAt: T0 - 1 }),
        row(U3, { ...closed, expiresAt: T0 - 1 }),
        row(U4, { expiresAt: T0 + 1 }),
        row(U5),
      ],
      ask: (repo) => repo.findOpenExpired(T0),
      expect: [U1, U2],
      order: 'any',
    },
    {
      name: 'findByExecutor',
      rows: [
        row(U1),
        row(U2, { executorId: STRANGER }),
        row(U3, closed),
        row(U4, { kind: OTHER_KIND, key: OTHER_KEY }),
      ],
      ask: (repo) => repo.findByExecutor(EXECUTOR),
      expect: [U1, U3, U4],
      order: 'any',
    },
    {
      name: 'findByKey',
      rows: [
        row(U1),
        row(U2, { executorId: STRANGER }),
        row(U3, closed),
        row(U4, { kind: OTHER_KIND }),
        row(U5, { key: OTHER_KEY }),
      ],
      ask: (repo) => repo.findByKey(KIND, KEY),
      expect: [U1, U2, U3],
      order: 'any',
    },
    {
      name: 'findOpenByExecutor',
      rows: [
        row(U1),
        row(U2, { executorId: STRANGER }),
        row(U3, closed),
        row(U4, { kind: OTHER_KIND, key: OTHER_KEY }),
      ],
      ask: (repo) => repo.findOpenByExecutor(EXECUTOR),
      expect: [U1, U4],
      order: 'any',
    },
  ],
}).describe();
