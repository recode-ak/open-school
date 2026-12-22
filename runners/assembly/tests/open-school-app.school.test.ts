import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  GetUserAccountUcDef,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import { SystemCaller } from 'dmg-core';
import { TempDir, testTrace } from 'dmg-core/testing';
import { ConsoleLogger } from '../src/console-logger';
import { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { U7_SCHOOL_STATIC } from '../src/school';

// Школа в сборке: списки менторов и организаторов задаёт сборка, не окружение.
// Выбор между переопределением и статикой — `createSchool` (`school.test.ts`);
// здесь — проводка порта `school` и граница окружения.

const env = (dbDir: string): OpenSchoolAppEnv => ({
  mode: 'test',
  dbDir,
  communityGroup: { id: 1, url: 'https://t.me/test-comm' },
  studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
});

let tmp: TempDir;

beforeEach(() => {
  tmp = TempDir.create('open-school-app-school-');
});

afterEach(() => {
  tmp.dispose();
});

const appWith = (school: { mentors?: string[]; organizers?: string[] }) =>
  new OpenSchoolApp(env(tmp.path), { logger: new ConsoleLogger(), school });

describe('OpenSchoolApp: список школы из сборки', () => {
  test('порт school переопределяет менторов и организаторов', () => {
    const app = appWith({ mentors: ['m-1'], organizers: ['o-1'] });

    expect(app.school.mentors).toEqual(['m-1']);
    expect(app.school.organizers).toEqual(['o-1']);
  });

  test('production с портом school — исключение сборки', () => {
    expect(
      () =>
        new OpenSchoolApp(
          { ...env(tmp.path), mode: 'production' },
          { logger: new ConsoleLogger(), school: { mentors: ['m-1'] } },
        ),
    ).toThrow('Порт school в production');
  });

  test('окружение списков не задаёт: поле `mentors` окружения игнорируется', () => {
    const app = new OpenSchoolApp(
      { ...env(tmp.path), mode: 'production', mentors: ['from-env'] } as never,
      { logger: new ConsoleLogger() },
    );

    expect(app.school.mentors).not.toContain('from-env');
    expect(app.school.mentors).toEqual([...U7_SCHOOL_STATIC.mentors]);
  });

  test('callers строится над ростером школы: uuid из списка менторов — isSchoolMentor() true, без роли MENTOR в записи', async () => {
    const listed = '22222222-2222-4222-8222-222222222222';
    await mkdir(join(tmp.path, 'users'), { recursive: true });
    await Bun.write(
      join(tmp.path, 'users', 'users.json'),
      JSON.stringify([
        {
          uuid: listed,
          name: 'Ментор школы',
          telegramId: 11,
          roles: ['GUEST'],
          createdAt: Date.UTC(2026, 5, 1),
        },
      ]),
    );
    const app = appWith({ mentors: [listed] });

    const subject = (await app.callers.resolve(listed, testTrace())).subject();

    expect(subject?.isSchoolMentor()).toBe(true);
    const account = await app.apiApp.dispatch(
      UserModuleDef,
      GetUserAccountUcDef.command({ uuid: listed }),
      new SystemCaller({ kind: 'useCase', module: 'probe', name: 'probe' }),
      testTrace(),
    );
    expect(account.ok && account.value.roles).toEqual(['GUEST']);
  });
});
