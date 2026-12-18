import { beforeEach, describe, expect, it } from 'bun:test';
import type { StudentState } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentIdleUc } from './get-student-idle.uc';
import { GetStudentProgressUc } from './get-student-progress.uc';
import {
  anonymous,
  closedSession,
  DAY,
  done,
  issued,
  MINUTE,
  makeEnv,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stranger,
  streamOf,
  studentState,
  T0,
} from './student-uc.fixture';

// Перенос `api/student/get-student-progress-uc.test.ts`: прогресс виден любому
// (allowAll); «Студент не найден» — not_found. Расчёты UI (вариант a)
// теперь в ответе: `progress { module, projects, card, tree, step?, lesson? }`.

const LESSON = '22222222-2222-4222-8222-222222222222';
let env: ReturnType<typeof makeEnv>;
const ask = (
  extra: { stepId?: string; lessonId?: string } = {},
  caller: Caller<StreamUser> = owner,
) =>
  new GetStudentProgressUc(env.deps, StreamModuleDef).handle(
    { studentId: STUDENT, ...extra },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  env.seedStudents(
    studentState('active', {
      steps: [done(STEP_1), issued(STEP_2)],
      currentStepId: STEP_2,
    }),
  );
});

describe('GetStudentProgressUc', () => {
  it('студент в виде и прогресс по снимку потока (1 из 2 шагов)', async () => {
    const res = expectOk(await ask());

    expect(res.student).toMatchObject({ uuid: STUDENT, status: 'active' });
    expect(res.progress?.module).toEqual({
      completed: 1,
      total: 2,
      percent: 50,
    });
    expect(res.progress?.projects).toEqual({
      completed: 0,
      total: 1,
      percent: 0,
    });
    expect(res.progress?.card.moduleProgress).toEqual({
      completed: 1,
      total: 2,
      percent: 50,
    });
    expect(res.progress?.tree.projects).toHaveLength(1);
  });

  it('standing — положение записи: учащийся с шагом впереди идёт по графику; ушедший — left', async () => {
    expect(expectOk(await ask()).progress?.standing).toBe('on_track');

    env.seedStudents(
      studentState('abandoned', {
        steps: [done(STEP_1)],
        currentStepId: STEP_1,
      }),
    );
    expect(expectOk(await ask()).progress?.standing).toBe('left');
  });

  it('step и lesson заполняются только при переданных stepId/lessonId', async () => {
    const bare = expectOk(await ask());
    expect(bare.progress?.step).toBeUndefined();
    expect(bare.progress?.lesson).toBeUndefined();

    const full = expectOk(await ask({ stepId: STEP_1, lessonId: LESSON }));
    expect(full.progress?.step).toBeDefined();
    expect(full.progress?.lesson).toMatchObject({
      lessonTitle: 'Урок 1',
      steps: [
        { stepId: STEP_1, status: 'completed', index: 1 },
        { stepId: STEP_2, status: 'current', index: 2 },
      ],
    });
  });

  it('нет потока — студент есть, progress нет', async () => {
    env.seedStudents(
      studentState('active', {
        streamId: '99999999-9999-4999-8999-999999999999',
      }),
    );
    const res = expectOk(await ask());
    expect(res.student.uuid).toBe(STUDENT);
    expect(res.progress).toBeUndefined();
  });

  it('студента нет — STUDENT_NOT_FOUND', async () => {
    expectErr(
      await new GetStudentProgressUc(env.deps, StreamModuleDef).handle(
        { studentId: '99999999-9999-4999-8999-999999999999' },
        owner,
        REQ,
      ),
      'STUDENT_NOT_FOUND',
    );
  });
});

describe('GetStudentProgressUc — отставание в card', () => {
  const HOUR = 60 * 60 * 1000;
  const OTHER_A = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const OTHER_B = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  it('отставание в card: lagging и часы с последней активности', async () => {
    // Ощутимо ниже 4 суток: отставание даёт только медиана учащихся.
    const now = T0 + 100 * HOUR;
    env = makeEnv(now);
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('active', {
        steps: [done(STEP_1, T0, T0), issued(STEP_2, T0)],
        currentStepId: STEP_2,
      }),
      studentState('active', {
        uuid: OTHER_A,
        userId: OTHER_A,
        steps: [issued(STEP_1, now - 10 * HOUR)],
      }),
      studentState('active', {
        uuid: OTHER_B,
        userId: OTHER_B,
        steps: [issued(STEP_1, now - 12 * HOUR)],
      }),
    );

    const card = expectOk(await ask()).progress?.card;

    expect(card?.lagLevel).toBe('lagging');
    expect(card?.hoursSinceLastActivity).toBe(100);
    // Последнее занятие — тоже на «сейчас»: шаг завершён в T0.
    expect(card?.hoursSinceLastStudy).toBe(100);
  });
});

// Дни без занятий — одно правило на всех: карточка прогресса (её читают
// «📊 Прогресс» и карточка в составе) и экран паузы (`getStudentIdle`) в один
// момент дают одно число — полные сутки простоя, как у обхода.
describe('GetStudentProgressUc — дни без занятий, как у экрана паузы', () => {
  it('4 сут 14 ч без занятий — 4 и в карточке, и в простое', async () => {
    const now = T0 + DAY + (4 * 24 + 14) * 60 * 60 * 1000;
    env = makeEnv(now);
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('active', {
        steps: [done(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
        currentStepId: STEP_2,
      }),
    );

    const card = expectOk(await ask()).progress?.card;
    const idle = expectOk(
      await new GetStudentIdleUc(env.deps, StreamModuleDef).handle(
        { streamId: STREAM, studentId: STUDENT },
        owner,
        REQ,
      ),
    );

    expect(idle.days).toBe(4);
    expect(card?.inactiveDays).toBe(idle.days);
  });
});

// Окно возврата на «сейчас»: `session` записи — на `this.now()`. Здесь — только
// транзит времени (`viewAt(now)` до выбора ветки ответа); правило срока и его
// граница — у `StudentAr.viewAt` (student.ar.test.ts).

describe('GetStudentProgressUc — окно возврата на «сейчас»', () => {
  const LAST = T0 + 10 * MINUTE;
  const UNTIL = LAST + (60 + 180) * MINUTE;
  const autoClosed = () =>
    closedSession(T0, LAST, 'timeout', { lastActionAt: LAST });

  const sessionAt = async (now: number) => {
    env = makeEnv(now);
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active', { studySessions: [autoClosed()] }));
    return expectOk(await ask()).student.session;
  };

  it('срок истёк — returnableUntil нет', async () => {
    const session = await sessionAt(UNTIL + 1);

    expect('returnableUntil' in session).toBe(false);
    expect(session.last?.closedBy).toBe('timeout');
  });
});

// «Ждёт итога» (Д-2): признак домена `StudentProgressDqs.awaitsOutcome()`
// — учится и все шаги снимка пройдены. Он нужен экранам прогресса и хаба,
// чтобы состояние записи не считалось на экране; лежит рядом с `module` внутри
// `progress` (его считает снимок потока): без потока `progress` нет вовсе —
// это проверяет тест «нет потока» выше.
// Правила самого признака — `student-progress.dqs.test.ts`; здесь — что UC его
// отдаёт и для каких записей.

describe('GetStudentProgressUc — «ждёт итога» (awaitsOutcome)', () => {
  const seed = (
    status: StudentState['status'],
    steps: StudentState['steps'],
  ) => {
    env = makeEnv();
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState(status, { steps }));
  };

  const awaits = async () => expectOk(await ask()).progress?.awaitsOutcome;

  it('учится, пройдены все шаги снимка, итога нет — ждёт', async () => {
    seed('active', [done(STEP_1), done(STEP_2)]);

    expect(await awaits()).toBe(true);
  });

  // Т3 Ф6 Д-2: с какого момента ждёт — поздняя отметка шага
  // (`StudentAr.programDoneAt`); не ждёт — поля нет.
  const since = async () => {
    const progress = expectOk(await ask()).progress;
    expect(progress).toBeDefined();
    return progress && 'awaitsOutcomeSince' in progress
      ? progress.awaitsOutcomeSince
      : 'нет поля';
  };

  it('ждёт итога — awaitsOutcomeSince — поздняя отметка шага', async () => {
    seed('active', [
      done(STEP_1, T0, T0 + 2 * DAY),
      done(STEP_2, T0, T0 + DAY),
    ]);

    expect(await since()).toBe(T0 + 2 * DAY);
  });

  it.each([
    ['шаги не все', 'active', [done(STEP_1, T0, T0 + DAY), issued(STEP_2)]],
    [
      'итог поставлен',
      'advanced',
      [done(STEP_1, T0, T0 + DAY), done(STEP_2, T0, T0 + DAY)],
    ],
    [
      'ушёл',
      'abandoned',
      [done(STEP_1, T0, T0 + DAY), done(STEP_2, T0, T0 + DAY)],
    ],
  ] as const)(
    'не ждёт (%s) — поля awaitsOutcomeSince нет',
    async (_, status, steps) => {
      seed(status, [...steps]);

      expect(await since()).toBe('нет поля');
    },
  );
});

// Дни в обучении (`progress.days`): правило — `StudentProgressDqs.daysInStudy`
// (student-progress.dqs.test.ts); здесь — что UC передаёт зону школы и «сейчас».

describe('GetStudentProgressUc — дни в обучении (days)', () => {
  /** 23:30 по школе (Asia/Oral, UTC+5), день записи; «сейчас» — 00:30 следующего дня. */
  const ENROLLED = Date.UTC(2026, 5, 1, 18, 30);
  const NOW = Date.UTC(2026, 5, 1, 19, 30);

  it('days считается по дням школы: 23:30 и 00:30 — второй день (в UTC был бы первый)', async () => {
    env = makeEnv(NOW);
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active', { enrolledAt: ENROLLED }));

    expect(expectOk(await ask()).progress?.days).toBe(2);
  });
});

// Данные карточки студента (С2): время, выпуск и диапазоны времени на шаг.
// Правила расчёта — `StudentProgressDqs` и `StudentAr.graduatedAt`; здесь —
// что UC их отдаёт и кому.

describe('GetStudentProgressUc — данные карточки студента', () => {
  /** Шаг за 5 минут внутри занятия: диапазон «от 5 до 15 минут», медиана 5. */
  const timedSteps = () =>
    studentState('active', {
      steps: [done(STEP_1, T0, T0 + 5 * MINUTE)],
      studySessions: [closedSession(T0 - MINUTE, T0 + 60 * MINUTE, 'self')],
    });

  it('progress.studyMs — сумма времени на шагах; нет времени — поля нет', async () => {
    env.seedStudents(timedSteps());
    expect(expectOk(await ask()).progress?.studyMs).toBe(5 * MINUTE);

    env.seedStudents(studentState('active', { steps: [issued(STEP_1)] }));
    const bare = expectOk(await ask()).progress;
    expect(bare).toBeDefined();
    expect(bare && 'studyMs' in bare).toBe(false);
  });

  it('progress.graduatedAt — момент выпуска у выпускника; у живого поля нет', async () => {
    env.seedStudents(studentState('advanced', { completedAt: T0 + DAY }));
    expect(expectOk(await ask()).progress?.graduatedAt).toBe(T0 + DAY);

    env.seedStudents(studentState('active'));
    const progress = expectOk(await ask()).progress;
    expect(progress).toBeDefined();
    expect(progress && 'graduatedAt' in progress).toBe(false);
  });

  it('прогресс «всё всем»: чужую запись читают посторонний user и guest, с типичным временем и диапазонами', async () => {
    env.seedStudents(timedSteps());

    for (const caller of [stranger, anonymous]) {
      const card = expectOk(await ask({}, caller)).progress?.card;
      expect(card?.medianTimeMinutes).toBe(5);
      expect(card?.stepTimeBands.map((band) => band.count)).toEqual([
        0, 0, 1, 0,
      ]);
    }
  });
});

// Пауза в учёбе: состояние паузы — в публичном прогрессе (виден любому, как
// карточка; spec К-11); сроки «📅» и сырые паузы записи — нет (план § 5а).
describe('GetStudentProgressUc — пауза', () => {
  const until = T0 + 7 * DAY;
  const PAUSE_KEYS = [
    'count',
    'current',
    'days',
    'leftDays',
    'offer',
    'termDays',
  ];
  /** Ключи вида записи: state без закрытых полей и ответы вопросов. */
  const STUDENT_KEYS = [
    'createdAt',
    'currentStepId',
    'enrolled',
    'enrolledAt',
    'inProgress',
    'neverStarted',
    'outcome',
    'passed',
    'session',
    'status',
    'steps',
    'streamId',
    'updatedAt',
    'userId',
    'uuid',
    'version',
  ];

  beforeEach(() => {
    env.seedStudents(
      studentState('active', {
        steps: [done(STEP_1), issued(STEP_2)],
        currentStepId: STEP_2,
        pauses: [
          { takenAt: T0 - DAY, until, extensions: 0, mentorToldUntil: until },
        ],
      }),
    );
  });

  it.each([
    ['сам студент', owner],
    ['посторонний', stranger],
    ['гость', anonymous],
  ])(
    '%s: progress.pause — идущая пауза, счёт и остаток; ключи — по списку',
    async (_, caller) => {
      const res = expectOk(await ask({}, caller));

      expect(res.progress?.pause).toMatchObject({
        current: { until, number: 1, extensions: 0 },
        count: 1,
        offer: 'extend',
      });
      expect(Object.keys(res.progress?.pause ?? {}).sort()).toEqual(PAUSE_KEYS);
      expect(Object.keys(res.progress?.pause.current ?? {}).sort()).toEqual([
        'extensions',
        'lastDay',
        'number',
        'until',
      ]);
      expect(res.progress).not.toHaveProperty('ends');
      // менторские поля `getStudentIdle` — нигде в публичном прогрессе
      for (const key of [
        'mentorLearnsAt',
        'mentorFromLastDay',
        'mentorToldLastDay',
        'keepEnds',
      ]) {
        expect(res).not.toHaveProperty(key);
        expect(res.progress).not.toHaveProperty(key);
        expect(res.progress?.card).not.toHaveProperty(key);
      }
      // «не считая паузы по» открыт в карточке (К-5а, план § 5а), не на верхнем уровне
      expect(res).not.toHaveProperty('pauseInIdleLastDay');
      expect(res.progress).not.toHaveProperty('pauseInIdleLastDay');
    },
  );

  it('на паузе: положение paused, карточка — начало счёта простоя', async () => {
    const res = expectOk(await ask({}, anonymous));

    expect(res.progress?.standing).toBe('paused');
    expect(res.progress?.card.idleFrom).toBe(T0);
    expect(res.progress?.card.idleFromStudy).toBe(false);
  });

  it('охранный: кончившаяся пауза в публичном прогрессе — ключи last по списку', async () => {
    env.seedStudents(
      studentState('active', {
        steps: [done(STEP_1), issued(STEP_2)],
        currentStepId: STEP_2,
        pauses: [{ takenAt: T0 - 9 * DAY, until: T0 - DAY, extensions: 0 }],
      }),
    );

    const res = expectOk(await ask({}, anonymous));

    expect(Object.keys(res.progress?.pause.last ?? {}).sort()).toEqual([
      'endedAt',
      'endedBy',
      'lastDay',
      'until',
    ]);
  });

  it('охранный: student — по списку ключей вида, сырых пауз нет', async () => {
    const res = expectOk(await ask({}, anonymous));

    expect(Object.keys(res.student).sort()).toEqual(STUDENT_KEYS);
  });
});
