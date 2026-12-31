import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import type { FateKey } from '@o-scl/domain/peer-review/contract';
import {
  ListTasksUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import {
  GetRoundUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  CompleteStudentUcDef,
  DropStudentUcDef,
  EnrollStudentUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { GuestCaller, UserCaller } from 'dmg-core';
import { InProcEventBus } from 'dmg-core/app';
import { expectOk, SettlingBus, TempDir, testTrace } from 'dmg-core/testing';
import { ConsoleLogger } from '../src/console-logger';
import { STUDENT_EXAMPLES_FILE } from '../src/data-layout';
import { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { polisSource } from '../src/polis-source';
import { ReviewRoundIds } from '../src/review-round-ids';
import { usersSource } from '../src/users-source';
import { OplogFiles } from './oplog-files';

// Связи stream → wish и stream → peer-review на настоящей сборке: события
// публикует UoW модуля `stream` при настоящем UC (`dispatch`), и они доходят до
// ER `wish` (fulfillWish) и `peer-review` (openReviewRound). Остальное —
// у тестов UC, ER и Job своих модулей. Каталог — временный; реакции шины
// дожидаемся до его удаления.

const STREAM = '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f10';
const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
const MENTOR = '66666666-6666-4666-8666-666666666666';
const MODULE = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
const STEP = '33333333-3333-4333-8333-333333333333';
const RESPONDENT = '11111111-1111-4111-8111-111111111111';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const LEARNER_ROW = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const T0 = Date.UTC(2026, 5, 1, 10);

const snapshot = [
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
];

const stream = {
  uuid: STREAM,
  schoolId: SCHOOL,
  title: 'Поток JS-1',
  description: 'Основной поток курса JavaScript',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: T0,
  status: 'active',
  contentSnapshot: snapshot,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
};

// Зачисление — в поток в наборе (F-4C), в идущий — заявка; остальные сценарии — в потоке в обучении.
const ENROLL_STREAM = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const enrollingStream = {
  ...stream,
  uuid: ENROLL_STREAM,
  title: 'Поток JS-2',
  status: 'enrollment',
};

const studentRow = (uuid: string, userId: string) => ({
  uuid,
  streamId: STREAM,
  userId,
  enrolledAt: T0,
  status: 'active',
  currentStepId: STEP,
  steps: [{ stepId: STEP, status: 'issued', issuedAt: T0 }],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
});

const env = (dbDir: string): OpenSchoolAppEnv => ({
  mode: 'test',
  dbDir,
  users: usersSource(dbDir, undefined),
  openPolis: polisSource(undefined),
  communityGroup: { id: 1, url: 'https://t.me/test-comm' },
  studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
});

/** Люди мира: polis добавляет в поток только тех, кого знает сервис людей. */
const users = (...ids: readonly string[]) =>
  JSON.stringify(
    ids.map((uuid, i) => ({
      uuid,
      name: `Человек ${i + 1}`,
      telegramId: i + 1,
      createdAt: T0,
    })),
  );

/** Круг отзывов судьбы, как его хранит polis: поток, о ком и чем кончилось. */
async function roundOf(
  app: OpenSchoolApp,
  [scopeId, subjectId, fateKind]: readonly [
    string,
    string,
    FateKey['fateKind'],
  ],
) {
  const { roundId } = new ReviewRoundIds({ scopeId, subjectId, fateKind });
  const res = await app.apiApp.dispatch(
    QuestionnairesModuleDef,
    GetRoundUcDef.command({ roundId }),
    new GuestCaller(),
    testTrace(),
  );
  return res.ok ? res.value : undefined;
}

/** Ждёт записи реакции `module/op` в логе операций. */
async function waitReaction(dbDir: string, module: string, op: string) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const found = (await new OplogFiles(dbDir).records()).filter(
      (r) => r.module === module && r.op === op && r.kind === 'eventReaction',
    );
    if (found.length > 0) return found;
    await new Promise((r) => setTimeout(r, 20));
  }
  return [];
}

describe('OpenSchoolApp: события студента от UoW модуля stream доходят до ER', () => {
  let tmp: TempDir;
  let dir: string;
  let app: OpenSchoolApp;
  let bus: SettlingBus;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-student-');
    dir = tmp.path;
    await mkdir(join(dir, 'streams'), { recursive: true });
    await Bun.write(
      join(dir, 'streams', 'streams.json'),
      JSON.stringify([stream, enrollingStream]),
    );
    await Bun.write(
      join(dir, 'streams', 'students.json'),
      JSON.stringify([studentRow(LEARNER_ROW, LEARNER)]),
    );
    await Bun.write(
      join(dir, 'users', 'users.json'),
      users(MENTOR, LEARNER, RESPONDENT),
    );
    const logger = new ConsoleLogger();
    bus = new SettlingBus(new InProcEventBus(logger));
    app = new OpenSchoolApp(env(dir), { logger, eventBus: bus });
  });

  afterAll(async () => {
    await bus.delivered();
    tmp.dispose();
  });

  test('enrollStudent → stream.student.enrolled → ER fulfillWish (wish)', async () => {
    expectOk(
      await app.apiApp.dispatch(
        StreamModuleDef,
        EnrollStudentUcDef.command({ streamId: ENROLL_STREAM }),
        new UserCaller(openSchoolSubject({ uuid: RESPONDENT })),
        testTrace(),
      ),
    );

    expect(await waitReaction(dir, 'wish', 'fulfillWish')).not.toHaveLength(0);
    const rows = JSON.parse(
      await readFile(join(dir, STUDENT_EXAMPLES_FILE), 'utf8'),
    ) as Array<{ userId: string; awaitsLaunch?: boolean }>;
    expect(rows.find((r) => r.userId === RESPONDENT)?.awaitsLaunch).toBe(true);
  });

  test('completeStudent → stream.student.completed → ER openReviewRound (peer-review): круг в polis открыт', async () => {
    expectOk(
      await app.apiApp.dispatch(
        StreamModuleDef,
        CompleteStudentUcDef.command({
          streamId: STREAM,
          studentId: LEARNER_ROW,
          outcome: 'advanced',
        }),
        new UserCaller(openSchoolSubject({ uuid: MENTOR })),
        testTrace(),
      ),
    );
    await bus.delivered();

    expect(await roundOf(app, [STREAM, LEARNER, 'completed'])).toMatchObject({
      refs: { subjectOutcome: 'completed_passed', moduleOutcome: 'advanced' },
    });
  });
});

// Ушёл до старта и записался снова (leave-return Ф3, SC-9, П-4, П-4а) на
// настоящей сборке: уход в наборе открывает круг отзывов «ушёл» и дела авторов
// (`openReviewRound`); повторная запись — та же запись, событие `enrolled`
// закрывает круг и отменяет дела (`closeLeftRound`), а прочий его потребитель —
// `fulfillWish` — отвечает успехом. Ветки реакций — у тестов ER.
describe('OpenSchoolApp: ушёл в наборе и записался снова — окно «ушёл» закрыто, реакции enrolled без ошибок', () => {
  const LEAVER = '44444444-4444-4444-8444-444444444444';
  let tmp: TempDir;
  let dir: string;
  let app: OpenSchoolApp;
  let bus: SettlingBus;

  const leaver = new UserCaller(openSchoolSubject({ uuid: LEAVER }));
  const enroll = async () =>
    expectOk(
      await app.apiApp.dispatch(
        StreamModuleDef,
        EnrollStudentUcDef.command({ streamId: ENROLL_STREAM }),
        leaver,
        testTrace(),
      ),
    );
  const json = async <T>(path: string): Promise<T> =>
    JSON.parse(await readFile(join(dir, path), 'utf8')) as T;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-reenroll-');
    dir = tmp.path;
    await mkdir(join(dir, 'streams'), { recursive: true });
    await Bun.write(
      join(dir, 'streams', 'streams.json'),
      JSON.stringify([enrollingStream]),
    );
    await Bun.write(join(dir, 'users', 'users.json'), users(MENTOR, LEAVER));
    const logger = new ConsoleLogger();
    bus = new SettlingBus(new InProcEventBus(logger));
    app = new OpenSchoolApp(env(dir), { logger, eventBus: bus });
  });

  afterAll(async () => {
    await bus.delivered();
    tmp.dispose();
  });

  test('запись → уход → запись снова: та же запись «зачислен», окно и задача «ушёл» закрыты, реакции второй enrolled — успех', async () => {
    const first = await enroll();
    if (first.outcome !== 'enrolled') throw new Error(first.outcome);
    await bus.delivered();
    expectOk(
      await app.apiApp.dispatch(
        StreamModuleDef,
        DropStudentUcDef.command({
          streamId: ENROLL_STREAM,
          studentId: first.studentId,
        }),
        leaver,
        testTrace(),
      ),
    );
    await bus.delivered();
    const left = [ENROLL_STREAM, LEAVER, 'left'] as const;
    const opened = await roundOf(app, left);
    expect(opened).toMatchObject({ refs: { subjectOutcome: 'never_started' } });
    expect(opened?.closed).toBeUndefined();
    const before = (await new OplogFiles(dir).records()).length;

    const again = await enroll();
    await bus.delivered();

    expect(again).toEqual({ outcome: 'enrolled', studentId: first.studentId });
    const rows = await json<Array<{ userId: string; awaitsLaunch?: boolean }>>(
      STUDENT_EXAMPLES_FILE,
    );
    expect(
      rows.filter((r) => r.userId === LEAVER).map((r) => r.awaitsLaunch),
    ).toEqual([true]);
    expect((await roundOf(app, left))?.closed).toMatchObject({ by: 'app' });
    const polisId = new DerivedPolisIds(app.school.polis.id, ENROLL_STREAM)
      .polisId;
    const tasks = expectOk(
      await app.apiApp.dispatch(
        ProjectsModuleDef,
        ListTasksUcDef.command({ polisId }),
        leaver,
        testTrace(),
      ),
    );
    const windowTasks = tasks.filter(
      (t) => t.app?.refs?.roundId === opened?.roundId,
    );
    expect(windowTasks).not.toHaveLength(0);
    expect(windowTasks.map((t) => t.state)).toEqual(
      windowTasks.map(() => 'cancelled'),
    );
    const reactions = (await new OplogFiles(dir).records())
      .slice(before)
      .filter((r) => r.kind === 'eventReaction');
    expect(reactions.map((r) => `${r.module}/${r.op}`).sort()).toEqual([
      'peer-review/closeLeftRound',
      'peer-review/tellRound',
      'stream/openCompletableTask',
      'stream/openCompletableTask',
      'task/tellExpiredTask',
      'task/tellExpiredTask',
      'wish/fulfillWish',
      'wish/settleCourseWish',
    ]);
    expect(reactions.filter((r) => !r.result.ok)).toEqual([]);
  });
});

// Лимит попыток кодового слова на настоящей сборке: попытка пишется в
// `streams/enrollment-attempts.json` в той же единице работы, что и ответ
// `wrong_key`; повтор запроса с тем же `requestId` отдаёт сохранённый ответ и
// счёт не удваивает (D-56); слова в файле нет.
describe('OpenSchoolApp: неверное кодовое слово пишет попытку в файл попыток', () => {
  const KEYED_STREAM = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const KEY = 'секретное-слово';
  const WRONG = 'не-то-слово-123';
  const ENROLLEE = '99999999-9999-4999-8999-999999999999';
  let tmp: TempDir;
  let dir: string;
  let app: OpenSchoolApp;
  let bus: SettlingBus;

  const enroll = (word: string, requestId?: string) =>
    app.apiApp.dispatch(
      StreamModuleDef,
      EnrollStudentUcDef.command({
        streamId: KEYED_STREAM,
        enrollmentKey: word,
      }),
      new UserCaller(openSchoolSubject({ uuid: ENROLLEE })),
      testTrace(requestId),
    );

  const attemptRows = async () =>
    JSON.parse(
      await readFile(join(dir, 'streams', 'enrollment-attempts.json'), 'utf8'),
    ) as Array<{ userId: string; streamId: string; failures: number }>;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-attempts-');
    dir = tmp.path;
    await mkdir(join(dir, 'streams'), { recursive: true });
    await Bun.write(
      join(dir, 'streams', 'streams.json'),
      JSON.stringify([
        { ...enrollingStream, uuid: KEYED_STREAM, enrollmentKey: KEY },
      ]),
    );
    const logger = new ConsoleLogger();
    bus = new SettlingBus(new InProcEventBus(logger));
    app = new OpenSchoolApp(env(dir), { logger, eventBus: bus });
  });

  afterAll(async () => {
    await bus.delivered();
    tmp.dispose();
  });

  test('повтор запроса с тем же requestId — сохранённый ответ, счёт не удваивается', async () => {
    const first = expectOk(await enroll(WRONG, 'same-request'));
    const again = expectOk(await enroll(WRONG, 'same-request'));

    expect(first).toEqual({ outcome: 'wrong_key', attemptsLeft: 2 });
    expect(again).toEqual(first);
    const rows = await attemptRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.failures).toBe(1);
  });
});
