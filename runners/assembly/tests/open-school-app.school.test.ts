import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expectOk, TempDir, testTrace, testUuid } from 'dmg-core/testing';
import { ConsoleLogger } from '../src/console-logger';
import { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { polisSource } from '../src/polis-source';
import { U7_SCHOOL_STATIC } from '../src/school';
import { usersSource } from '../src/users-source';

// Школа в сборке: списки менторов и организаторов задаёт сборка, не окружение.
// Выбор между переопределением и статикой — `createSchool` (`school.test.ts`);
// здесь — проводка порта `school` и граница окружения.

const env = (dbDir: string): OpenSchoolAppEnv => ({
  mode: 'test',
  dbDir,
  users: usersSource(dbDir, undefined),
  openPolis: polisSource(undefined),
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
    const mentors = [testUuid('ментор')];
    const organizers = [testUuid('организатор')];
    const app = appWith({ mentors, organizers });

    expect(app.school.mentors).toEqual(mentors);
    expect(app.school.organizers).toEqual(organizers);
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
      {
        ...env(tmp.path),
        mode: 'production',
        // Люди из файла — не для production: сервис, до которого дело не доходит.
        users: usersSource(tmp.path, 'http://127.0.0.1:9'),
        openPolis: polisSource('http://127.0.0.1:9'),
        mentors: ['from-env'],
      } as never,
      { logger: new ConsoleLogger() },
    );

    expect(app.school.mentors).not.toContain('from-env');
    expect(app.school.mentors).toEqual([...U7_SCHOOL_STATIC.mentors]);
  });

  test('callers строится над ростером школы: uuid из списка менторов — isSchoolMentor() true, роли в записи нет', async () => {
    const listed = '22222222-2222-4222-8222-222222222222';
    await mkdir(join(tmp.path, 'users'), { recursive: true });
    await Bun.write(
      join(tmp.path, 'users', 'users.json'),
      JSON.stringify([
        {
          uuid: listed,
          name: 'Ментор школы',
          telegramId: 11,
          createdAt: Date.UTC(2026, 5, 1),
        },
      ]),
    );
    await Bun.write(join(tmp.path, 'members', 'members.json'), '[]');
    const app = appWith({ mentors: [listed] });

    const subject = expectOk(
      await app.callers.resolve(listed, testTrace()),
    ).subject();

    expect(subject?.isSchoolMentor()).toBe(true);
  });
});
