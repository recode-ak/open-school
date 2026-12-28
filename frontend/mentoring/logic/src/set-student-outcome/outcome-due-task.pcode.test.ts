import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  STREAM_TASK_KINDS,
  StudentErrors,
  type StudentProgress,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ServiceSilent } from '@o-scl/fe-app';
import { movedTo, TaskCaseHost, usersFound } from '@o-scl/fe-app/testing';
import {
  LearningUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { mentoringCodes } from '../mentoring-codes';
import {
  MENTOR,
  profileOf,
  refuse,
  STUDENT_NAME,
  STUDENT_RECORD,
  STUDENT_USER,
  streamId,
  streamOf,
  studentView,
  subjectContext,
} from '../mentoring-world.test-kit';

// Задача ментора «Пора поставить итог» в «Моих задачах» (вклад менторинга в
// место «вид задачи»): показ — прогресс записи одним чтением
// (`getStudentProgress`: «ждёт итога» и с какого момента), название потока
// (`getStream`) и имя студента (`getUsersByIds`); «о ком» — студент, «с
// какого момента» — поздняя отметка шага. Задачи нет — запись не ждёт итога,
// запись другого потока, отказ чтения записи «нет записи», «не этому» или
// «гость», `refs` не по схеме; прочий отказ и отказ `getStream` — дефект.
// «🏁 Поставить итог» — переход на экран итога, UC не вызван.
// Хозяин места — подставной (`TaskCaseHost`); тексты карточки и строку
// «Новой задачи» держит снимок карточек бота — здесь показ без текстов.

const STREAM = streamId(1);
const TITLE = 'Поток 1';
const DONE_AT = Date.UTC(2026, 11, 12, 5);
const REFS = {
  studentId: STUDENT_RECORD,
  userId: STUDENT_USER,
  streamId: STREAM,
} as const;

const trace = requestTrace('r-act');

type Progress = NonNullable<StudentProgress['progress']>;

/** Расчёты прогресса записи целиком, как их отдаёт домен: программа пройдена, итога нет. */
const FULL_PROGRESS: Progress = {
  module: { completed: 3, total: 3, percent: 100 },
  projects: { completed: 1, total: 1, percent: 100 },
  awaitsOutcome: false,
  standing: 'awaiting_outcome',
  card: {
    moduleProgress: { completed: 3, total: 3, percent: 100 },
    medianTimeMinutes: null,
    stepTimeBands: [],
    hoursSinceLastActivity: 0,
    inactiveDays: 0,
    lagLevel: 'on_track',
    idleFromStudy: false,
    sessions: { count: 0, closed: 0, unclosed: 0 },
  },
  pause: NO_PAUSE,
  tree: { projects: [] },
};

/** Ответ `getStudentProgress`: запись потока `stream`, прогресс с признаком «ждёт итога». */
/** Ответ `getStudentProgress`: запись потока `stream`, прогресс с признаком «ждёт итога». */
const progressOf = (
  progress: Partial<Progress> | undefined,
  stream: string = STREAM,
): StudentProgress => ({
  student: { ...studentView({ status: 'active' }), streamId: stream },
  ...(progress === undefined
    ? {}
    : { progress: { ...FULL_PROGRESS, ...progress } }),
});

const AWAITS: Partial<Progress> = {
  awaitsOutcome: true,
  awaitsOutcomeSince: DONE_AT,
  // Ждёт итога — паузу взять нельзя
  pause: { ...NO_PAUSE, offer: 'none', noneReason: 'awaits_outcome' },
};

/** Мир задачи: запись ждёт итога, поток идёт, профиль студента есть. */
const kitOf = (refs: Readonly<Record<string, string>> = REFS) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.outcomeDue, refs },
      mentoringCodes(),
      [StreamsUiModuleDef, LearningUiModuleDef, PeerReviewUiModuleDef],
    ),
  );
  kit.ucs.answer(GetStudentProgressUcDef, () => ok(progressOf(AWAITS)));
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(streamOf(1, { status: 'active', title: TITLE })),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    usersFound(profileOf(STUDENT_USER, STUDENT_NAME)),
  );
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const caseOf = (screen: Opened) => TaskCaseHost.caseOf(screen.view());

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('задача «Пора поставить итог» в «Моих задачах» — показ', () => {
  test('З-1. ждёт итога: данные — имя студента и название потока, вариант «Поставить итог»; о ком — студент, с какого момента — поздняя отметка шага', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)).toEqual({
      plug: 'outcomeDueTask',
      key: STREAM_TASK_KINDS.outcomeDue,
      variants: [{ action: 'outcomeDueTask.outcome' }],
      given: { refs: REFS },
      take: { who: STUDENT_USER, since: DONE_AT },
      data: {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
        name: STUDENT_NAME,
        streamTitle: TITLE,
      },
    });
    expect(callsOf(kit, 'getStudentProgress')).toEqual([
      { studentId: STUDENT_RECORD },
    ]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([
      { userIds: [STUDENT_USER] },
    ]);
  });

  test('З-1. момента нет — «о ком» без «с какого момента»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentProgressUcDef, () =>
      ok(progressOf({ awaitsOutcome: true })),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.take).toEqual({ who: STUDENT_USER });
  });

  test('З-1. профиля студента нет — имя «Студент», показ есть', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, usersFound());

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({ name: 'Студент' });
    expect(faultsOf(kit)).toEqual([]);
  });

  test.each([
    {
      when: 'запись не ждёт итога',
      answer: progressOf({ awaitsOutcome: false }),
    },
    { when: 'прогресса нет', answer: progressOf(undefined) },
    {
      when: 'запись другого потока',
      answer: progressOf(AWAITS, streamId(2)),
    },
  ])(
    'З-1. $when — задачи нет: карточки нет, экран открыт',
    async ({ answer }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentProgressUcDef, ok(answer));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(caseOf(screen)).toBeUndefined();
      expect(faultsOf(kit)).toEqual([]);
    },
  );

  test.each<{ error: DomainError }>([
    { error: StudentErrors.NOT_FOUND.make() },
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'allowAll',
        denyMessage: 'Нет доступа',
      }),
    },
    { error: CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }) },
  ])(
    'З-1. отказ чтения записи $error.code — задачи нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentProgressUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(caseOf(screen)).toBeUndefined();
      expect(faultsOf(kit)).toEqual([]);
    },
  );

  test('З-1. refs не по схеме вида — задачи нет, ничего не читают', async () => {
    const kit = kitOf({ studentId: 'не-uuid' });

    const screen = await open(kit);

    expect(caseOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test.each([
    {
      when: 'прочий отказ чтения записи',
      uc: GetStudentProgressUcDef,
      fault: 'outcomeDueTask: отказ чтения записи SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'outcomeDueTask: отказ чтения потока SERVER_INTERNAL',
    },
  ])(
    'З-1. $when — дефект: экран задач отказывает целиком',
    async ({ uc, fault }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

      const screen = await open(kit);

      expect(screen.view().status).toBe('refused');
      expect(faultsOf(kit)).toEqual([fault]);
    },
  );

  test.each([GetStudentProgressUcDef, GetStreamUcDef])(
    'polis молчит, читая $name, — ServiceSilent с его отказом',
    async (uc) => {
      const kit = kitOf();
      const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
      kit.ucs.answer(uc, refuse(silent));

      await open(kit);

      const [fault] = kit.faults.map(({ error }) => error);
      expect(fault).toBeInstanceOf(ServiceSilent);
      expect(fault).toMatchObject({ refusal: { code: silent.code } });
    },
  );
});

describe('задача «Пора поставить итог» — «🏁 Поставить итог»', () => {
  test('З-1. «🏁 Поставить итог» — переход на экран итога этой записи, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await screen.act({
      action: 'outcomeDueTask.outcome',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('studentOutcome', {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
      }),
    );
    expect(kit.ucs.calls).toHaveLength(before);
  });
});
