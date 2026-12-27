import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { CourseModuleDef, GetStepUcDef } from '@o-scl/domain/course/contract';
import {
  GrantRoleUcDef,
  MemberModuleDef,
  RevokeRoleUcDef,
} from '@o-scl/domain/member/contract';
import type { MemberRole } from '@o-scl/domain/member/testing';
import {
  RegisterByTelegramUcDef,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import { SystemCaller } from 'dmg-core';
import { expectOk, TempDir, testTrace, testUuid } from 'dmg-core/testing';
import type { OpenSchoolApp } from '../src/open-school-app';
import { polisSource } from '../src/polis-source';
import { usersSource } from '../src/users-source';
import { SettlingApps } from './settling-apps';

// Кто раздаёт права: обе роли — `member`, модуль `user` ролей не знает. Насквозь:
// вызывающий — из `app.callers`, итог — файлами каталога. Пути файлов — словами,
// не из `DATA_FILES`: тест держит, что роль и личка лежат отдельно от людей.

const USERS = 'users/users.json';
const MEMBERS = 'members/members.json';

const at = Date.UTC(2026, 5, 1, 10);
const MODULE = testUuid('module');
const STEP = testUuid('step');
const DRAFT = testUuid('draft');

const uuidOf = (person: string) => testUuid(`person:${person}`);

const user = (person: string, i: number, extra: object = {}) => ({
  uuid: uuidOf(person),
  name: `Человек ${i}`,
  telegramId: i,
  createdAt: at,
  updatedAt: at,
  version: 0,
  ...extra,
});

const member = (person: string, ...roles: MemberRole[]) => ({
  uuid: uuidOf(person),
  roles,
  createdAt: at,
  updatedAt: at,
  version: 0,
});

/** Шаги чужого модуля, опубликованный и черновик: обычному человеку их тело закрыто. */
const COURSE = {
  'courses/modules.json': [
    {
      uuid: MODULE,
      title: 'Основы JS',
      description: 'Синтаксис языка',
      authorId: uuidOf('посторонний'),
      status: 'published',
      projects: [],
      createdAt: at,
    },
  ],
  'courses/steps.json': [
    {
      uuid: STEP,
      moduleId: MODULE,
      kind: 'text',
      description: 'Шаг',
      content: 'Текст шага',
      status: 'published',
      createdAt: at,
    },
    {
      uuid: DRAFT,
      moduleId: MODULE,
      kind: 'text',
      description: 'Черновик',
      content: 'Текст черновика',
      status: 'draft',
      createdAt: at,
    },
  ],
};

const apps = new SettlingApps();
let tmp: TempDir;
let app: OpenSchoolApp;

/** Приложение над каталогом с этими людьми и участниками. */
const appOver = async (
  users: readonly object[],
  members: readonly object[],
): Promise<OpenSchoolApp> => {
  const files = { ...COURSE, [USERS]: users, [MEMBERS]: members };
  for (const [file, rows] of Object.entries(files)) {
    await Bun.write(join(tmp.path, file), JSON.stringify(rows));
  }
  return apps.build(
    {
      mode: 'test',
      dbDir: tmp.path,
      users: usersSource(tmp.path, undefined),
      openPolis: polisSource(undefined),
      communityGroup: { id: 1, url: 'https://t.me/test-comm' },
      studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
    },
    {
      school: {
        mentors: [uuidOf('ментор школы')],
        organizers: [uuidOf('организатор школы')],
      },
    },
  );
};

beforeEach(() => {
  tmp = TempDir.create('open-school-app-member-');
});

afterEach(async () => {
  await apps.delivered();
  tmp.dispose();
});

const callerOf = async (person: string) =>
  expectOk(
    await app.callers.resolve(
      person === 'гость' ? undefined : uuidOf(person),
      testTrace(),
    ),
  );

const answerOf = (
  res: { ok: true } | { ok: false; error: { code: string } },
) => (res.ok ? 'успех' : res.error.code);

/** Тело шага чужого модуля: опубликованного — право автора, черновика — модератора. */
const readStep = async (person: string, stepId = STEP) =>
  answerOf(
    await app.apiApp.dispatch(
      CourseModuleDef,
      GetStepUcDef.command({ stepId }),
      await callerOf(person),
      testTrace(),
    ),
  );

/** Выдача роли от имени человека `who`. */
const grant = (role: MemberRole) => async (who: string, userId: string) =>
  answerOf(
    await app.apiApp.dispatch(
      MemberModuleDef,
      GrantRoleUcDef.command({ userId, role }),
      await callerOf(who),
      testTrace(),
    ),
  );

/** Снятие роли от имени человека `who`. */
const revoke = (role: MemberRole) => async (who: string, userId: string) =>
  answerOf(
    await app.apiApp.dispatch(
      MemberModuleDef,
      RevokeRoleUcDef.command({ userId, role }),
      await callerOf(who),
      testTrace(),
    ),
  );

/** Операции, которые раздают права: `who` — над человеком `userId`. */
const OPERATIONS = {
  'выдать модератора': grant('MODERATOR'),
  'снять модератора': revoke('MODERATOR'),
  'выдать автора': grant('AUTHOR'),
  'снять автора': revoke('AUTHOR'),
};

type Operation = keyof typeof OPERATIONS;
const ALL = Object.keys(OPERATIONS) as Operation[];

/** Файлы прав байт в байт. */
const filesNow = async () => ({
  users: await Bun.file(join(tmp.path, USERS)).text(),
  members: await Bun.file(join(tmp.path, MEMBERS)).text(),
});

type Row = { uuid: string; roles?: string[] };

/** Запись человека в файле каталога. */
const rowOf = async (file: string, person: string) => {
  const rows: Row[] = await Bun.file(join(tmp.path, file)).json();
  return rows.find((row) => row.uuid === uuidOf(person));
};

describe('OpenSchoolApp: кто раздаёт права', () => {
  /** Не модераторы — каждый пробует и над другим, и над собой. */
  const PLAIN = [
    'автор',
    'ментор школы',
    'организатор школы',
    'обычный человек',
  ];

  beforeEach(async () => {
    app = await appOver(
      [
        user('модератор', 1),
        user('другой', 2),
        ...PLAIN.map((person, i) => user(person, i + 3)),
      ],
      [
        member('модератор', 'MODERATOR'),
        // Есть что снять: обе роли.
        member('другой', 'MODERATOR', 'AUTHOR'),
        member('автор', 'AUTHOR'),
      ],
    );
  });

  test.each(ALL)('%s: модератор — успех', async (operation) => {
    expect(await OPERATIONS[operation]('модератор', uuidOf('другой'))).toBe(
      'успех',
    );
  });

  test.each(
    ALL.flatMap((operation) => [
      ...PLAIN.flatMap((who) => [
        { operation, who, whom: 'другой', answer: 'ACCESS_DENIED' },
        { operation, who, whom: who, answer: 'ACCESS_DENIED' },
      ]),
      { operation, who: 'гость', whom: 'другой', answer: 'UNAUTHORIZED' },
    ]),
  )(
    '$operation: $who над «$whom» — $answer, файлы прав не тронуты',
    async ({ operation, who, whom, answer }) => {
      const before = await filesNow();

      expect(await OPERATIONS[operation](who, uuidOf(whom))).toBe(answer);

      expect(await filesNow()).toEqual(before);
    },
  );

  test.each(
    ALL.flatMap((operation) => [
      { operation, who: 'модератор', answer: 'USER_NOT_FOUND' },
      ...PLAIN.map((who) => ({ operation, who, answer: 'ACCESS_DENIED' })),
      { operation, who: 'гость', answer: 'UNAUTHORIZED' },
    ]),
  )(
    '$operation над неизвестным: $who — $answer, файлы прав не тронуты',
    async ({ operation, who, answer }) => {
      const before = await filesNow();

      expect(await OPERATIONS[operation](who, uuidOf('никто'))).toBe(answer);

      expect(await filesNow()).toEqual(before);
    },
  );

  test('роль автора живёт в members.json: выдана — тело шага открыто, снята — закрыто, users.json не тронут', async () => {
    const { users } = await filesNow();
    const person = 'обычный человек';
    expect(await readStep(person)).toBe('ACCESS_DENIED');

    await OPERATIONS['выдать автора']('модератор', uuidOf(person));

    expect((await rowOf(MEMBERS, person))?.roles).toEqual(['AUTHOR']);
    expect(await readStep(person)).toBe('успех');

    await OPERATIONS['снять автора']('модератор', uuidOf(person));

    expect((await rowOf(MEMBERS, person))?.roles).toEqual([]);
    expect(await readStep(person)).toBe('ACCESS_DENIED');
    expect((await filesNow()).users).toBe(users);
  });

  test('модератор живёт в members.json: выдан — черновик открыт, снят — закрыт, users.json не тронут', async () => {
    const { users } = await filesNow();
    const person = 'обычный человек';
    expect(await readStep(person, DRAFT)).toBe('ACCESS_DENIED');

    await OPERATIONS['выдать модератора']('модератор', uuidOf(person));

    expect((await rowOf(MEMBERS, person))?.roles).toEqual(['MODERATOR']);
    expect(await readStep(person, DRAFT)).toBe('успех');

    await OPERATIONS['снять модератора']('модератор', uuidOf(person));

    expect((await rowOf(MEMBERS, person))?.roles).toEqual([]);
    expect(await readStep(person, DRAFT)).toBe('ACCESS_DENIED');
    expect((await filesNow()).users).toBe(users);
  });
});

// Страж не пускает такой каталог ни в один вход (`data-dir-guard.test.ts`);
// здесь — что и мимо него роли не пропадут молча.
test('прежняя запись человека: чтение и регистрация — отказ, роли и личка в файле целы', async () => {
  const PERSON = 'прежний администратор и автор';
  const old = { roles: ['ADMIN', 'AUTHOR'], directChannel: 'blocked' };
  app = await appOver([user(PERSON, 1, old)], []);
  const before = await filesNow();

  await expect(callerOf(PERSON)).rejects.toThrow('SERVER_INTERNAL');
  const registered = await app.apiApp.dispatch(
    UserModuleDef,
    RegisterByTelegramUcDef.command({ telegramId: 2, name: 'Новичок' }),
    new SystemCaller({ kind: 'app', module: 'test', name: 'register' }),
    testTrace(),
  );

  expect(answerOf(registered)).toBe('SERVER_INTERNAL');
  expect(await filesNow()).toEqual(before);
});
