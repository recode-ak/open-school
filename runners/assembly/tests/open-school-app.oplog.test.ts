import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  EnrollStudentUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { ListUsersUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { userSubject } from '@o-scl/domain/user/testing';
import { UserCaller } from 'dmg-core';
import type { OperationRecord } from 'dmg-core/app';
import { TempDir, testTrace } from 'dmg-core/testing';
import { ConsoleLogger } from '../src/console-logger';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { SettlingApps } from './settling-apps';

// Лог операций приложения (`<dbDir>/oplog`): один прогон на настоящей сборке.
// Маска `F.sensitive` — одна проводка: метка поля из Def действует в логе
// сборки. Метки остальных полей держат снимок `docs/state` и тесты меток
// модулей, поведение маски — пакет (`RecordMask`, `SensitiveMask`).

const ADMIN = '10000000-0000-4000-8000-000000000001';
const MENTOR = '10000000-0000-4000-8000-000000000004';
const LEARNER = '10000000-0000-4000-8000-000000000005';
const STREAM = '20000000-0000-4000-8000-000000000003';
const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
const MODULE = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
const STEP = '33333333-3333-4333-8333-333333333333';
const T0 = Date.UTC(2026, 5, 1, 10);

/** Кодовое слово потока: `F.sensitive`, в логе его быть не должно. */
const KEY = 'KEY-SECRET-42';

const enrollingStream = {
  uuid: STREAM,
  schoolId: SCHOOL,
  title: 'Поток JS-2',
  description: 'Поток с кодовым словом',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: T0,
  status: 'enrollment',
  enrollmentKey: KEY,
  contentSnapshot: [
    {
      projectId: '11111111-1111-4111-8111-111111111111',
      projectTitle: 'Введение',
      lessons: [
        {
          lessonId: '22222222-2222-4222-8222-222222222222',
          lessonTitle: 'Урок 1',
          stepIds: [STEP],
        },
      ],
    },
  ],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
};

/** Сборки файла: уборка каталога — после их реакций (`delivered()`). */
const apps = new SettlingApps();

const env = (dbDir: string): OpenSchoolAppEnv => ({
  mode: 'test',
  dbDir,
  communityGroup: { id: 1, url: 'https://t.me/test-comm' },
  studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
});

/** Сырые строки лога операций приложения (`<dbDir>/oplog/*.jsonl`). */
async function oplogLines(dbDir: string): Promise<string[]> {
  const dir = join(dbDir, 'oplog');
  const files = await readdir(dir).catch(() => [] as string[]);
  const lines = await Promise.all(
    files.map(async (f) => (await readFile(join(dir, f), 'utf8')).split('\n')),
  );
  return lines.flat().filter((l) => l !== '');
}

describe('OpenSchoolApp: лог операций', () => {
  let tmp: TempDir;
  let lines: string[];

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-oplog-');
    await mkdir(join(tmp.path, 'streams'), { recursive: true });
    await Bun.write(
      join(tmp.path, 'streams', 'streams.json'),
      JSON.stringify([enrollingStream]),
    );
    await Bun.write(join(tmp.path, 'streams', 'students.json'), '[]');
    const app = apps.build(env(tmp.path), {
      logger: new ConsoleLogger(),
    });

    await app.apiApp.dispatch(
      StreamModuleDef,
      EnrollStudentUcDef.command({ streamId: STREAM, enrollmentKey: KEY }),
      new UserCaller(userSubject({ uuid: LEARNER, roles: ['SUBSCRIBER'] })),
      testTrace(),
    );

    lines = await oplogLines(tmp.path);
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('прогон пишет лог; кодовое слово в нём скрыто меткой F.sensitive', () => {
    const enroll = lines
      .map((l) => JSON.parse(l) as OperationRecord)
      .find((r) => r.module === 'stream' && r.op === 'enrollStudent');

    expect(enroll).toBeDefined();
    expect(
      (enroll?.input as { enrollmentKey?: unknown } | undefined)?.enrollmentKey,
    ).toBe('[redacted]');
    for (const line of lines) expect(line).not.toContain(KEY);
  });
});

describe('OpenSchoolApp: срок хранения лога операций', () => {
  let tmp: TempDir;
  let dir: string;

  beforeAll(() => {
    tmp = TempDir.create('open-school-app-oplog-retain-');
    dir = tmp.path;
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('retainDays: 90 — файл старше 90 дней удаляется, свежий остаётся', async () => {
    const dayFile = (ago: number) =>
      `${new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)}.jsonl`;
    const oplog = join(dir, 'oplog');
    await mkdir(oplog, { recursive: true });
    const stale = dayFile(120);
    const fresh = dayFile(10);
    const row = JSON.stringify({
      at: 1,
      module: 'm',
      op: 'o',
      kind: 'useCase',
    });
    await Bun.write(join(oplog, stale), `${row}\n`);
    await Bun.write(join(oplog, fresh), `${row}\n`);

    const app = apps.build(env(dir), { logger: new ConsoleLogger() });
    await app.apiApp.dispatch(
      UserModuleDef,
      ListUsersUcDef.command({}),
      new UserCaller(userSubject({ uuid: ADMIN, roles: ['ADMIN'] })),
      testTrace(),
    );

    const files = await readdir(oplog);
    expect(files).not.toContain(stale);
    expect(files).toContain(fresh);
  });
});
