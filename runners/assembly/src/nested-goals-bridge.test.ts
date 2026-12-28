import { describe, expect, it } from 'bun:test';
import {
  AddGoalUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { type Caller, SystemCaller, UserCaller } from 'dmg-core';
import { ApiApp } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  TEST_TRACE,
  testAppContext,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company, type OpenPolisSource, polis } from 'open-polis/connect';
import { NestedGoalsBridge } from './nested-goals-bridge';

const [POLIS, LEADER] = [testUuid(1), testUuid(2)];
const [GOAL, INNER, OTHER] = [testUuid(3), testUuid(4), testUuid(5)];
const caller = new SystemCaller({
  kind: 'useCase',
  module: 'probe',
  name: 'probe',
});

const appOver = (source: OpenPolisSource, mode: 'test' | 'development') => {
  const bridge = new NestedGoalsBridge(source, mode);
  const context = testAppContext().app;
  const app = new ApiApp(context, [polis(source), bridge.projects()]);
  const goal = { result: 'Готово', managerId: LEADER };
  return {
    create: (projectId: string, name: string, by: Caller = caller) =>
      app.dispatch(
        ProjectsModuleDef,
        CreateProjectUcDef.command({
          ...goal,
          projectId,
          polisId: POLIS,
          name,
        }),
        by,
        testTrace(),
      ),
    add: (goalId: string, projectId: string, name: string) =>
      app.dispatch(
        ProjectsModuleDef,
        AddGoalUcDef.command({ ...goal, goalId, projectId, name }),
        caller,
        TEST_TRACE,
      ),
    get: (projectId: string) =>
      app.dispatch(
        ProjectsModuleDef,
        GetProjectUcDef.command({ projectId }),
        caller,
        TEST_TRACE,
      ),
  };
};
const memory = (): OpenPolisSource => ({
  app: 'open-school',
  companies: [
    company({
      polisId: POLIS,
      name: 'Поток',
      ownerApp: 'open-school',
      leader: { personId: LEADER, name: 'Ментор' },
    }),
  ],
});

describe('NestedGoalsBridge', () => {
  it('вложенная цель — проект того же полиса, названный по внешней', async () => {
    const app = appOver(memory(), 'test');
    expectOk(await app.create(GOAL, 'Айгерим — учёба'));

    expectOk(await app.add(GOAL, INNER, 'Лендинг'));

    expect(expectOk(await app.get(INNER))).toMatchObject({
      name: 'Айгерим — учёба: Лендинг',
      polis: { polisId: POLIS },
    });
  });

  it('повтор и занятое имя — отказы по договору `addGoal`', async () => {
    const app = appOver(memory(), 'test');
    expectOk(await app.create(GOAL, 'Айгерим — учёба'));
    expectOk(await app.add(GOAL, INNER, 'Лендинг'));

    expectErr(await app.add(GOAL, INNER, 'Лендинг'), 'PROJECT_ID_TAKEN');
    const taken = await app.add(GOAL, OTHER, 'Лендинг');
    expectErr(taken, 'PROJECT_NAME_TAKEN');
    expectErr(await app.add(OTHER, OTHER, 'Лендинг'), 'PROJECT_NOT_FOUND');
  });

  it('остальное — как без моста: запрос человека повтором не считается', async () => {
    const app = appOver(memory(), 'test');
    const leader = new UserCaller({ uuid: LEADER });

    expectOk(await app.create(GOAL, 'Итоги', leader));
  });

  it('живому polis вне тестов плоских целей не заводят', async () => {
    const url = 'http://127.0.0.1:9';
    const app = appOver({ url, app: 'open-school' }, 'development');

    expectErr(await app.add(GOAL, INNER, 'Лендинг'), 'OPERATION_NOT_FOUND');
  });

  it('боевой запуск без пакета с `addGoal` — отказ сразу', () => {
    expect(() => NestedGoalsBridge.guard('production')).toThrow('D-DEBT-68');
    expect(() => NestedGoalsBridge.guard('development')).not.toThrow();
  });
});
