import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { CourseModuleDef, GetStepUcDef } from '@o-scl/domain/course/contract';
import {
  GrantRoleUcDef,
  MemberModuleDef,
  RevokeRoleUcDef,
} from '@o-scl/domain/member/contract';
import {
  GrantAdminUcDef,
  ListUsersUcDef,
  RevokeAdminUcDef,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import { TempDir, testTrace, testUuid } from 'dmg-core/testing';
import type { OpenSchoolApp } from '../src/open-school-app';
import { SettlingApps } from './settling-apps';

// Кто раздаёт права: администратора — `user`, роль автора — `member`. Насквозь:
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

const author = (person: string) => ({
  uuid: uuidOf(person),
  roles: ['AUTHOR'],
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

const callerOf = (person: string) =>
  app.callers.resolve(
    person === 'гость' ? undefined : uuidOf(person),
    testTrace(),
  );

const answerOf = (
  res: { ok: true } | { ok: false; error: { code: string } },
) => (res.ok ? 'успех' : res.error.code);

/** Тело шага чужого модуля: опубликованного — право автора, черновика — администратора. */
const readStep = async (person: string, stepId = STEP) =>
  answerOf(
    await app.apiApp.dispatch(
      CourseModuleDef,
      GetStepUcDef.command({ stepId }),
      await callerOf(person),
      testTrace(),
    ),
  );

/** Право администратора насквозь: список людей. */
const listUsers = async (person: string) =>
  answerOf(
    await app.apiApp.dispatch(
      UserModuleDef,
      ListUsersUcDef.command({}),
      await callerOf(person),
      testTrace(),
    ),
  );

/** Операции, которые раздают права: `who` — над человеком `userId`. */
const OPERATIONS = {
  grantAdmin: async (who: string, userId: string) =>
    answerOf(
      await app.apiApp.dispatch(
        UserModuleDef,
        GrantAdminUcDef.command({ userId }),
        await callerOf(who),
        testTrace(),
      ),
    ),
  revokeAdmin: async (who: string, userId: string) =>
    answerOf(
      await app.apiApp.dispatch(
        UserModuleDef,
        RevokeAdminUcDef.command({ userId }),
        await callerOf(who),
        testTrace(),
      ),
    ),
  grantRole: async (who: string, userId: string) =>
    answerOf(
      await app.apiApp.dispatch(
        MemberModuleDef,
        GrantRoleUcDef.command({ userId, role: 'AUTHOR' }),
        await callerOf(who),
        testTrace(),
      ),
    ),
  revokeRole: async (who: string, userId: string) =>
    answerOf(
      await app.apiApp.dispatch(
        MemberModuleDef,
        RevokeRoleUcDef.command({ userId, role: 'AUTHOR' }),
        await callerOf(who),
        testTrace(),
      ),
    ),
};

type Operation = keyof typeof OPERATIONS;
const ALL = Object.keys(OPERATIONS) as Operation[];

/** Файлы прав байт в байт. */
const filesNow = async () => ({
  users: await Bun.file(join(tmp.path, USERS)).text(),
  members: await Bun.file(join(tmp.path, MEMBERS)).text(),
});

type Row = { uuid: string; admin?: boolean; roles?: string[] };

/** Запись человека в файле каталога. */
const rowOf = async (file: string, person: string) => {
  const rows: Row[] = await Bun.file(join(tmp.path, file)).json();
  return rows.find((row) => row.uuid === uuidOf(person));
};

describe('OpenSchoolApp: кто раздаёт права', () => {
  /** Не администраторы — каждый пробует и над другим, и над собой. */
  const PLAIN = [
    'автор',
    'ментор школы',
    'организатор школы',
    'обычный человек',
  ];

  beforeEach(async () => {
    app = await appOver(
      [
        user('администратор', 1, { admin: true }),
        // Есть что снять: и признак администратора, и роль автора.
        user('другой', 2, { admin: true }),
        ...PLAIN.map((person, i) => user(person, i + 3)),
      ],
      [author('другой'), author('автор')],
    );
  });

  test.each(ALL)('%s: администратор — успех', async (operation) => {
    expect(await OPERATIONS[operation]('администратор', uuidOf('другой'))).toBe(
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
    (['grantRole', 'revokeRole'] as const).flatMap((operation) => [
      { operation, who: 'администратор', answer: 'USER_NOT_FOUND' },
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

    await OPERATIONS.grantRole('администратор', uuidOf(person));

    expect((await rowOf(MEMBERS, person))?.roles).toEqual(['AUTHOR']);
    expect(await readStep(person)).toBe('успех');

    await OPERATIONS.revokeRole('администратор', uuidOf(person));

    expect((await rowOf(MEMBERS, person))?.roles).toEqual([]);
    expect(await readStep(person)).toBe('ACCESS_DENIED');
    expect((await filesNow()).users).toBe(users);
  });

  test('администратор живёт в users.json: назначен — список людей открыт, снят — закрыт, members.json не тронут', async () => {
    const { members } = await filesNow();
    const person = 'обычный человек';
    expect(await listUsers(person)).toBe('ACCESS_DENIED');

    await OPERATIONS.grantAdmin('администратор', uuidOf(person));

    expect((await rowOf(USERS, person))?.admin).toBe(true);
    expect(await listUsers(person)).toBe('успех');

    await OPERATIONS.revokeAdmin('администратор', uuidOf(person));

    expect((await rowOf(USERS, person))?.admin).toBeUndefined();
    expect(await listUsers(person)).toBe('ACCESS_DENIED');
    expect((await filesNow()).members).toBe(members);
  });
});

describe('OpenSchoolApp: прежняя запись человека прав не даёт', () => {
  const PERSON = 'прежний администратор и автор';

  beforeEach(async () => {
    app = await appOver(
      [
        user(PERSON, 1, {
          roles: ['ADMIN', 'AUTHOR'],
          directChannel: 'blocked',
        }),
      ],
      [],
    );
  });

  test('запись читается: человек узнан, личка неизвестна', async () => {
    const caller = await callerOf(PERSON);

    expect(caller.kind).toBe('user');
    expect(caller.subject()?.name()).toBe('Человек 1');
    expect(caller.subject()?.directChannel()).toBeUndefined();
  });

  test('роль AUTHOR — тело опубликованного шага закрыто', async () => {
    expect(await readStep(PERSON)).toBe('ACCESS_DENIED');
  });

  test('роль ADMIN — черновик закрыт', async () => {
    expect(await readStep(PERSON, DRAFT)).toBe('ACCESS_DENIED');
  });

  test('роль ADMIN — список людей закрыт', async () => {
    expect(await listUsers(PERSON)).toBe('ACCESS_DENIED');
  });
});
