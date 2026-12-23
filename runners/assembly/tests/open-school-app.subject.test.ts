import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { CourseModuleDef, GetStepUcDef } from '@o-scl/domain/course/contract';
import {
  GetQuestionnairesByUserUcDef,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  CreateStreamUcDef,
  ListGroupOutsidersUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { ListUsersUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { TempDir, testTrace, testUuid } from 'dmg-core/testing';
import type { OpenSchoolApp } from '../src/open-school-app';
import { SettlingApps } from './settling-apps';

// Права насквозь: запись человека и список школы → вызывающий → операция.
// Правила политик проверяют их юниты; здесь — что ответ роли доходит до них из
// своего источника. Вызывающий — только из `app.callers`: чем устроен субъект,
// тест не знает.

const at = Date.UTC(2026, 5, 1, 10);

/**
 * Люди: поля записи человека — здесь, роль автора — записью участника, менторы
 * и организаторы школы — портом `school`. «Роль MENTOR только в записи» —
 * запись прежнего вида.
 */
const RECORDS = {
  администратор: { admin: true },
  автор: {},
  'ментор школы': {},
  'организатор школы': {},
  'роль MENTOR только в записи': { roles: ['MENTOR'] },
  'обычный человек': {},
} as const;

type Person = keyof typeof RECORDS;
type Who = Person | 'гость';
type Answer = 'успех' | 'ACCESS_DENIED' | 'UNAUTHORIZED';

const PEOPLE = Object.keys(RECORDS) as Person[];
const uuidOf = (person: Person) => testUuid(`person:${person}`);

/** Посторонний: автор модуля и владелец анкет — никто из вызывающих. */
const STRANGER = testUuid('person:посторонний');
const MODULE = testUuid('module');
const PROJECT = testUuid('project');
const LESSON = testUuid('lesson');
const PUBLISHED = testUuid('step:опубликован');
const DRAFT = testUuid('step:черновик');

const step = (uuid: string, status: 'published' | 'draft') => ({
  uuid,
  moduleId: MODULE,
  kind: 'text',
  description: 'Шаг',
  content: 'Текст шага',
  status,
  createdAt: at,
});

/** Файлы данных: люди, участники и опубликованный модуль с двумя шагами. */
const FILES = {
  'users/users.json': PEOPLE.map((person, i) => ({
    uuid: uuidOf(person),
    name: `Человек ${i + 1}`,
    telegramId: i + 1,
    createdAt: at,
    ...RECORDS[person],
  })),
  'members/members.json': [
    { uuid: uuidOf('автор'), roles: ['AUTHOR'], createdAt: at },
  ],
  'courses/modules.json': [
    {
      uuid: MODULE,
      title: 'Основы JS',
      description: 'Синтаксис языка',
      authorId: STRANGER,
      status: 'published',
      projects: [
        {
          uuid: PROJECT,
          title: 'Введение',
          status: 'published',
          lessonIds: [LESSON],
        },
      ],
      createdAt: at,
    },
  ],
  'courses/lessons.json': [
    {
      uuid: LESSON,
      moduleId: MODULE,
      title: 'Урок 1',
      status: 'published',
      stepIds: [PUBLISHED, DRAFT],
      mentorStepIds: [],
      createdAt: at,
    },
  ],
  'courses/steps.json': [step(PUBLISHED, 'published'), step(DRAFT, 'draft')],
};

describe('OpenSchoolApp: права людей насквозь', () => {
  const apps = new SettlingApps();
  let tmp: TempDir;
  let app: OpenSchoolApp;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-subject-');
    for (const [file, rows] of Object.entries(FILES)) {
      const path = join(tmp.path, file);
      await mkdir(join(path, '..'), { recursive: true });
      await Bun.write(path, JSON.stringify(rows));
    }
    app = apps.build(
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
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  const callerOf = (who: Who) =>
    app.callers.resolve(who === 'гость' ? undefined : uuidOf(who), testTrace());

  const getStep = async (stepId: string, who: Who) =>
    app.apiApp.dispatch(
      CourseModuleDef,
      GetStepUcDef.command({ stepId }),
      await callerOf(who),
      testTrace(),
    );

  const answerOf = (
    res: { ok: true } | { ok: false; error: { code: string } },
  ) => (res.ok ? 'успех' : res.error.code);

  test.each<[Who, Answer]>([
    ['администратор', 'успех'],
    ['автор', 'успех'],
    ['ментор школы', 'успех'],
    ['организатор школы', 'ACCESS_DENIED'],
    ['роль MENTOR только в записи', 'ACCESS_DENIED'],
    ['обычный человек', 'ACCESS_DENIED'],
    ['гость', 'ACCESS_DENIED'],
  ])('опубликованный шаг: %s — %s', async (who, answer) => {
    expect(answerOf(await getStep(PUBLISHED, who))).toBe(answer);
  });

  test.each<[Who, Answer]>([
    ['администратор', 'успех'],
    ['автор', 'ACCESS_DENIED'],
    ['ментор школы', 'ACCESS_DENIED'],
    ['организатор школы', 'ACCESS_DENIED'],
    ['роль MENTOR только в записи', 'ACCESS_DENIED'],
    ['обычный человек', 'ACCESS_DENIED'],
    ['гость', 'ACCESS_DENIED'],
  ])('черновик шага чужого модуля: %s — %s', async (who, answer) => {
    expect(answerOf(await getStep(DRAFT, who))).toBe(answer);
  });

  test.each<[Who, Answer]>([
    ['администратор', 'ACCESS_DENIED'],
    ['автор', 'ACCESS_DENIED'],
    ['ментор школы', 'успех'],
    ['организатор школы', 'ACCESS_DENIED'],
    ['роль MENTOR только в записи', 'ACCESS_DENIED'],
    ['обычный человек', 'ACCESS_DENIED'],
    ['гость', 'UNAUTHORIZED'],
  ])('создать поток: %s — %s', async (who, answer) => {
    const res = await app.apiApp.dispatch(
      StreamModuleDef,
      CreateStreamUcDef.command({
        title: 'Поток JS-1',
        description: 'Основной поток курса JavaScript',
        moduleId: MODULE,
        startDate: Date.UTC(2099, 0, 1, 14),
      }),
      await callerOf(who),
      testTrace(),
    );

    expect(answerOf(res)).toBe(answer);
  });

  test.each<[Who, Answer]>([
    ['администратор', 'успех'],
    ['автор', 'ACCESS_DENIED'],
    ['ментор школы', 'ACCESS_DENIED'],
    ['организатор школы', 'успех'],
    ['роль MENTOR только в записи', 'ACCESS_DENIED'],
    ['обычный человек', 'ACCESS_DENIED'],
    ['гость', 'UNAUTHORIZED'],
  ])('участники группы без основания: %s — %s', async (who, answer) => {
    const res = await app.apiApp.dispatch(
      StreamModuleDef,
      ListGroupOutsidersUcDef.command({}),
      await callerOf(who),
      testTrace(),
    );

    expect(answerOf(res)).toBe(answer);
  });

  test.each<[Who, Answer]>([
    ['администратор', 'успех'],
    ['автор', 'ACCESS_DENIED'],
    ['ментор школы', 'ACCESS_DENIED'],
    ['организатор школы', 'ACCESS_DENIED'],
    ['роль MENTOR только в записи', 'ACCESS_DENIED'],
    ['обычный человек', 'ACCESS_DENIED'],
    ['гость', 'UNAUTHORIZED'],
  ])('анкеты другого человека: %s — %s', async (who, answer) => {
    const res = await app.apiApp.dispatch(
      QuestionnaireModuleDef,
      GetQuestionnairesByUserUcDef.command({ userId: STRANGER }),
      await callerOf(who),
      testTrace(),
    );

    expect(answerOf(res)).toBe(answer);
  });

  test.each<[Who, Answer]>([
    ['администратор', 'успех'],
    ['автор', 'ACCESS_DENIED'],
    ['ментор школы', 'ACCESS_DENIED'],
    ['организатор школы', 'ACCESS_DENIED'],
    ['роль MENTOR только в записи', 'ACCESS_DENIED'],
    ['обычный человек', 'ACCESS_DENIED'],
    ['гость', 'UNAUTHORIZED'],
  ])('список людей: %s — %s', async (who, answer) => {
    const res = await app.apiApp.dispatch(
      UserModuleDef,
      ListUsersUcDef.command({}),
      await callerOf(who),
      testTrace(),
    );

    expect(answerOf(res)).toBe(answer);
  });
});
