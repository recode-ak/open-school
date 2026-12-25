import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, type InputOf, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testUuid } from 'dmg-core/testing';
import {
  DAY,
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  OTHER_STREAM,
  STEP_1,
  STEP_2,
  STREAM,
  streamOf,
  studentState,
  T0,
} from '../uc/student-uc.fixture';
import { SyncStudentTasksJob } from './sync-student-tasks.job';

// Задание собирает ждущее в записях — заявки в идущий поток и задачи простоя
// (по отметкам обхода, правило — `StudentAr`, Д-4) — находит потоки одним
// чтением и зовёт `syncTasks` по одному разу на вид от системы задания.
// Конверты — `EnrollmentRequestTask`, `StudentIdleTasks`; ветки сверки —
// `TaskSyncDcs`.

const GONE_STREAM = testUuid(90);
const REQ_A = testUuid(1);
const REQ_B = testUuid(2);
const USER_A = testUuid(11);
const USER_B = testUuid(12);
const AT_A = T0 - 3 * DAY;
const AT_B = T0 - DAY;

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(
    streamOf('active'),
    streamOf('active', { uuid: OTHER_STREAM, mentorId: OTHER_ID }),
  );
  tasks = new StubFacade(TaskModuleDef).answer(SyncTasksUcDef, () =>
    ok({ opened: 0, closed: 0 }),
  );
});

const run = async () =>
  expectOk(
    await new SyncStudentTasksJob(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncStudentTasksJobDef)),
  );

const inputs = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);
/** Вход `syncTasks` одного вида; вида не было — `undefined`. */
const syncOf = (kind: string) =>
  tasks.received
    // `received` не типизирован по Def: заглушка отвечает только на `syncTasks`
    .map(({ input }) => input as InputOf<typeof SyncTasksUcDef>)
    .find((input) => input.kind === kind);
const {
  enrollmentRequest,
  returnRequest,
  studyStalled,
  studentIdle,
  outcomeDue,
} = STREAM_TASK_KINDS;

describe('SyncStudentTasksJob', () => {
  it('ждущие заявки двух потоков — один syncTasks вида: ключ, refs, ментор своего потока, since — подача', async () => {
    env.seedStudents(
      studentState('requested', {
        uuid: REQ_A,
        userId: USER_A,
        enrolledAt: AT_A,
      }),
      studentState('requested', {
        uuid: REQ_B,
        userId: USER_B,
        streamId: OTHER_STREAM,
        enrolledAt: AT_B,
      }),
      studentState('active', { uuid: testUuid(3) }),
      studentState('declined', { uuid: testUuid(4) }),
      studentState('enrolled', { uuid: testUuid(5) }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 5, failed: 0 });
    expect(inputs()[0]).toEqual([
      'syncTasks',
      {
        kind: STREAM_TASK_KINDS.enrollmentRequest,
        items: [
          {
            key: REQ_A,
            refs: { studentId: REQ_A, userId: USER_A, streamId: STREAM },
            executorIds: [MENTOR_ID],
            since: AT_A,
          },
          {
            key: REQ_B,
            refs: {
              studentId: REQ_B,
              userId: USER_B,
              streamId: OTHER_STREAM,
            },
            executorIds: [OTHER_ID],
            since: AT_B,
          },
        ],
      },
    ]);
    expect(tasks.received.map(({ caller }) => caller.kind)).toEqual([
      'system',
      'system',
      'system',
      'system',
      'system',
    ]);
  });

  it('ждущие просьбы вернуться — свой syncTasks вида: ключ — запись, ментор потока, since — подача просьбы; отклонённая — нет', async () => {
    env.seedStudents(
      studentState('abandoned', {
        uuid: REQ_A,
        userId: USER_A,
        returnRequest: { at: AT_A, leftAt: AT_A - DAY },
      }),
      studentState('abandoned', {
        uuid: REQ_B,
        userId: USER_B,
        streamId: OTHER_STREAM,
        returnRequest: {
          at: AT_A,
          leftAt: AT_A - DAY,
          declined: { at: AT_B, reason: 'Нет' },
        },
      }),
      studentState('abandoned', {
        uuid: testUuid(6),
        streamId: GONE_STREAM,
        returnRequest: { at: AT_A, leftAt: AT_A - DAY },
      }),
    );

    await run();

    expect(syncOf(returnRequest)).toEqual({
      kind: returnRequest,
      items: [
        {
          key: REQ_A,
          refs: { studentId: REQ_A, userId: USER_A, streamId: STREAM },
          executorIds: [MENTOR_ID],
          since: AT_A,
        },
      ],
    });
  });

  it('заявка без потока — пропуск', async () => {
    env.seedStudents(
      studentState('requested', { uuid: REQ_A, streamId: GONE_STREAM }),
    );

    await run();

    expect(syncOf(enrollmentRequest)).toEqual({
      kind: enrollmentRequest,
      items: [],
    });
  });

  it('ждущего нет — syncTasks каждого вида с пустым списком: так закрываются решённые без события', async () => {
    const report = await run();

    expect(report).toEqual({ processed: 5, failed: 0 });
    expect(inputs()).toEqual(
      [
        enrollmentRequest,
        returnRequest,
        studyStalled,
        studentIdle,
        outcomeDue,
      ].map((kind) => ['syncTasks', { kind, items: [] }]),
    );
  });

  it('отказ syncTasks одного вида не останавливает другие — {processed: 4, failed: 1} и запись в лог', async () => {
    tasks.answer(SyncTasksUcDef, ({ kind }) =>
      kind === enrollmentRequest
        ? CoreErrors.SERVER_INTERNAL.err()
        : ok({ opened: 0, closed: 0 }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 4, failed: 1 });
    expect(syncOf(studentIdle)).toBeDefined();
    expect(env.ctx.logs.some((l) => l.level === 'error')).toBe(true);
  });

  it.each([
    {
      case: 'что-то изменила — строка info с числами и видом',
      opened: 2,
      closed: 1,
      logged: 1,
    },
    { case: 'без перемен — лога нет', opened: 0, closed: 0, logged: 0 },
  ])('сверка $case', async ({ opened, closed, logged }) => {
    tasks.answer(SyncTasksUcDef, ({ kind }) =>
      ok(
        kind === enrollmentRequest
          ? { opened, closed }
          : { opened: 0, closed: 0 },
      ),
    );

    await run();

    const infos = env.ctx.logs.filter(
      (l) => l.level === 'info' && l.source === 'syncStudentTasks',
    );
    expect(infos).toEqual(
      Array.from({ length: logged }, () =>
        expect.objectContaining({
          message: `Сверка задач: открыто ${opened}, закрыто ${closed}`,
          meta: { kind: STREAM_TASK_KINDS.enrollmentRequest },
        }),
      ),
    );
  });
});

// П-4: задачи простоя — по отметкам обхода и правилу `StudentAr` (Д-4), а не по
// дням: сверка раньше обхода в день порога задачи не заводит.
describe('SyncStudentTasksJob — задачи простоя', () => {
  const NOW = T0 + 10 * DAY;
  const STUDENT_AT = T0 + 5 * DAY;
  const MENTOR_AT = T0 + 7 * DAY;
  const studentMark = {
    kind: 'inactivity_warn_student' as const,
    sentAt: STUDENT_AT,
  };
  const mentorMark = {
    kind: 'inactivity_warn_mentor' as const,
    sentAt: MENTOR_AT,
  };
  const A = testUuid(21);
  const USER = testUuid(31);
  const idle = (extra: Parameters<typeof studentState>[1] = {}) =>
    studentState('active', { uuid: A, userId: USER, ...extra });
  const refs = { studentId: A, userId: USER, streamId: STREAM };

  beforeEach(() => env.ctx.setNow(NOW));

  it('учащийся с отметкой студента — «Учёба стоит» ему, since — отметка; с отметкой ментора — «не занимается» ментору потока', async () => {
    env.seedStudents(idle({ notices: [studentMark, mentorMark] }));

    await run();

    expect(syncOf(studyStalled)).toEqual({
      kind: studyStalled,
      items: [{ key: A, refs, executorIds: [USER], since: STUDENT_AT }],
    });
    expect(syncOf(studentIdle)).toEqual({
      kind: studentIdle,
      items: [{ key: A, refs, executorIds: [MENTOR_ID], since: MENTOR_AT }],
    });
  });

  it('ментор — из потока записи (другой поток — его ментор)', async () => {
    env.seedStudents(
      idle({ streamId: OTHER_STREAM, notices: [studentMark, mentorMark] }),
    );

    await run();

    expect(syncOf(studentIdle)?.items).toEqual([
      expect.objectContaining({ executorIds: [OTHER_ID] }),
    ]);
  });

  it.each([
    ['без отметок (6-й день до обхода)', idle(), [], []],
    [
      'напомнить позже — срок в будущем',
      idle({
        notices: [studentMark, mentorMark],
        mentorKeep: { at: T0 + 8 * DAY, until: NOW + DAY },
      }),
      [studyStalled],
      [],
    ],
    [
      'напомнить позже — срок вышел, отметка старше решения (до обхода)',
      idle({
        notices: [studentMark, mentorMark],
        mentorKeep: { at: T0 + 8 * DAY, until: NOW - DAY },
      }),
      [studyStalled],
      [],
    ],
    [
      'зачисленный с прежними отметками',
      studentState('enrolled', { uuid: A, notices: [studentMark, mentorMark] }),
      [],
      [],
    ],
    [
      'ждёт итога',
      idle({
        notices: [studentMark, mentorMark],
        steps: [
          {
            stepId: STEP_1,
            status: 'completed',
            issuedAt: T0,
            completedAt: T0,
          },
          {
            stepId: STEP_2,
            status: 'completed',
            issuedAt: T0,
            completedAt: T0,
          },
        ],
      }),
      [],
      [],
    ],
  ] as const)(
    '%s — задач простоя нет сверх ожидаемых',
    async (_, state, stalled, mentor) => {
      env.seedStudents(state);

      await run();

      expect(syncOf(studyStalled)?.items.length).toBe(stalled.length);
      expect(syncOf(studentIdle)?.items.length).toBe(mentor.length);
    },
  );

  it('запись в потоке в наборе — задач нет; поток не найден — пропуск', async () => {
    env.seedStreams(streamOf('enrollment'));
    env.seedStudents(
      idle({ notices: [studentMark, mentorMark] }),
      idle({
        uuid: testUuid(22),
        streamId: testUuid(90),
        notices: [studentMark, mentorMark],
      }),
    );

    await run();

    expect(syncOf(studyStalled)?.items).toEqual([]);
    expect(syncOf(studentIdle)?.items).toEqual([]);
  });

  it('все виды одним прогоном: заявки — по-прежнему', async () => {
    env.seedStudents(
      idle({ notices: [studentMark] }),
      studentState('requested', { uuid: REQ_A, userId: USER_A }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 5, failed: 0 });
    expect(syncOf(enrollmentRequest)?.items).toHaveLength(1);
    expect(syncOf(studyStalled)?.items).toHaveLength(1);
    expect(syncOf(studentIdle)?.items).toEqual([]);
  });
});

// Т3 Ф6 П-3: задача «Пора поставить итог» — по правилу «ждёт итога»
// (`StudentIdleFacts`/`StudentProgressDqs`), момент — поздняя отметка шага
// (`StudentAr.programDoneAt`), ментор — поток записи.
describe('SyncStudentTasksJob — задача «Пора поставить итог»', () => {
  const A = testUuid(41);
  const USER = testUuid(51);
  const LATE = T0 + 2 * DAY;
  const allDone = [
    { stepId: STEP_1, status: 'completed', issuedAt: T0, completedAt: LATE },
    { stepId: STEP_2, status: 'completed', issuedAt: T0, completedAt: T0 },
  ] as const;
  const awaiting = (extra: Parameters<typeof studentState>[1] = {}) =>
    studentState('active', {
      uuid: A,
      userId: USER,
      steps: [...allDone],
      ...extra,
    });

  it('ждущий итога в идущем потоке — элемент ментору потока, since — поздняя отметка шага', async () => {
    env.seedStudents(awaiting());

    await run();

    expect(syncOf(outcomeDue)).toEqual({
      kind: outcomeDue,
      items: [
        {
          key: A,
          refs: { studentId: A, userId: USER, streamId: STREAM },
          executorIds: [MENTOR_ID],
          since: LATE,
        },
      ],
    });
  });

  it('ментор — из потока записи (другой поток — его ментор)', async () => {
    env.seedStudents(awaiting({ streamId: OTHER_STREAM }));

    await run();

    expect(syncOf(outcomeDue)?.items).toEqual([
      expect.objectContaining({ executorIds: [OTHER_ID] }),
    ]);
  });

  it.each([
    [
      'не все шаги',
      awaiting({
        steps: [
          {
            stepId: STEP_1,
            status: 'completed',
            issuedAt: T0,
            completedAt: LATE,
          },
          { stepId: STEP_2, status: 'issued', issuedAt: T0 },
        ],
      }),
    ],
    [
      'итог поставлен',
      studentState('advanced', { uuid: A, steps: [...allDone] }),
    ],
    [
      'ушёл',
      studentState('abandoned', {
        uuid: A,
        steps: [...allDone],
        abandonDetails: { who: 'self', cause: 'voluntary' },
      }),
    ],
    ['заявка', studentState('requested', { uuid: A, steps: [...allDone] })],
    ['поток не найден — пропуск', awaiting({ streamId: GONE_STREAM })],
  ] as const)('%s — задачи нет', async (_, state) => {
    env.seedStudents(state);

    await run();

    expect(syncOf(outcomeDue)).toEqual({ kind: outcomeDue, items: [] });
  });

  it('ждущий итога — задач простоя нет, прежние виды не тронуты', async () => {
    env.seedStudents(awaiting());

    await run();

    expect(syncOf(studyStalled)?.items).toEqual([]);
    expect(syncOf(studentIdle)?.items).toEqual([]);
    expect(syncOf(enrollmentRequest)?.items).toEqual([]);
  });
});
