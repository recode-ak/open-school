import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { ListPolisesUcDef, PolisModuleDef } from '@o-scl/domain/polis/contract';
import {
  ListProjectsUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import {
  ListStreamsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { GuestCaller } from 'dmg-core';
import { expectErr, expectOk, TempDir, testTrace } from 'dmg-core/testing';
import { company, type OpenPolisSource } from 'open-polis/connect';
import { TestOpenSchoolApp } from '../src/testing';

// Полис и проекты — внешние модули `open-polis`: здесь — что сборка ставит их
// из источника окружения и что школа живёт, когда polis молчит. Выбор
// источника — `polis-source.test.ts`.

const SCHOOL = '3f0c8a52-6d1e-4b7a-9c35-2e8f41d07b96';
const LEADER = 'a41d9e07-58c2-4f3b-8b6a-7d20c95e13f8';

let tmp: TempDir;

beforeEach(() => {
  tmp = TempDir.create('open-school-app-polis-');
});

afterEach(() => {
  tmp.dispose();
});

const caller = new GuestCaller();
const appOver = (openPolis?: OpenPolisSource) =>
  new TestOpenSchoolApp(tmp.path, {}, openPolis ? { openPolis } : {}).app
    .apiApp;

describe('OpenSchoolApp: полис и проекты', () => {
  test('источник окружения отвечает обоим модулям', async () => {
    const api = appOver({
      app: 'open-school',
      companies: [
        company({
          polisId: SCHOOL,
          name: 'U7 School',
          leader: { personId: LEADER, name: 'Анна' },
        }),
      ],
    });

    const polises = expectOk(
      await api.dispatch(
        PolisModuleDef,
        ListPolisesUcDef.command({}),
        caller,
        testTrace(),
      ),
    );
    expect(polises.map(({ name }) => name)).toEqual(['U7 School']);
    expect(
      expectOk(
        await api.dispatch(
          ProjectsModuleDef,
          ListProjectsUcDef.command({ polisId: SCHOOL }),
          caller,
          testTrace(),
        ),
      ),
    ).toEqual([]);
  });

  test('polis молчит — его вызов отказывает, потоки школы читаются', async () => {
    const api = appOver({ companies: [], down: true });

    expectErr(
      await api.dispatch(
        PolisModuleDef,
        ListPolisesUcDef.command({}),
        caller,
        testTrace(),
      ),
      'SERVICE_UNAVAILABLE',
    );
    expectOk(
      await api.dispatch(
        StreamModuleDef,
        ListStreamsUcDef.command({}),
        caller,
        testTrace(),
      ),
    );
  });
});
