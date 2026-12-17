import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  STREAM_TASK_KINDS,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import {
  LearningUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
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
  subjectContext,
} from '../mentoring-world.test-kit';

// Дело ментора «Пора поставить итог» в «Моих задачах» (вклад менторинга в
// место «вид дела»): показ — прогресс записи одним чтением
// (`getStudentProgress`: «ждёт итога» и с какого момента), название потока
// (`getStream`) и имя студента (`getUsersByIds`); «о ком» — студент, «с
// какого момента» — поздняя отметка шага. Дела нет — запись не ждёт итога,
// запись другого потока, отказ чтения записи «нет записи», «не этому» или
// «гость», `refs` не по схеме; прочий отказ и отказ `getStream` — дефект.
// «🏁 Поставить итог» — переход на экран итога, UC не вызван.
// Хозяин места — подставной (`TaskCaseHost`).

const STREAM = streamId(1);
const TITLE = 'Поток 1';
const DONE_AT = Date.UTC(2026, 11, 12, 5);
const REFS = {
  studentId: STUDENT_RECORD,
  userId: STUDENT_USER,
  streamId: STREAM,
} as const;
const OUTCOME_EFFECT =
  'откроется экран итога: выберешь один из трёх, студент получит сообщение';
const LINE =
  'Пора поставить итог: от него зависит, позовут ли человека на следующий модуль.';

const trace = requestTrace('r-act');

/** Ответ `getStudentProgress`: запись потока `stream`, прогресс с признаком «ждёт итога». */
const progressOf = (
  progress: Record<string, unknown> | undefined,
  stream: string = STREAM,
) => ({
  student: { uuid: STUDENT_RECORD, userId: STUDENT_USER, streamId: stream },
  ...(progress === undefined ? {} : { progress }),
});

const AWAITS = {
  awaitsOutcome: true,
  awaitsOutcomeSince: DONE_AT,
  // Ждёт итога — паузу взять нельзя
  pause: { ...NO_PAUSE, offer: 'none', noneReason: 'awaits_outcome' },
};

/** Мир дела: запись ждёт итога, поток идёт, профиль студента есть. */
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
    ok([profileOf(STUDENT_USER, STUDENT_NAME)]),
  );
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const cardOf = (screen: Opened) =>
  (screen.view().data as DataOf<typeof MyTasksScreenDef>).card;

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('дело «Пора поставить итог» в «Моих задачах» — показ', () => {
  test('З-1. ждёт итога: «что случилось» с именем и потоком, строка, «Новое дело», вариант «🏁 Поставить итог — что будет»; о ком — студент, с какого момента — поздняя отметка шага', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'outcomeDueTask',
        key: STREAM_TASK_KINDS.outcomeDue,
        texts: {
          title: `🏁 ${STUDENT_NAME} ждёт итога: программа модуля в потоке «${TITLE}» пройдена`,
          lines: [LINE],
          notice: `${STUDENT_NAME} ждёт итога — программа пройдена`,
        },
        variants: [
          {
            action: 'outcomeDueTask.outcome',
            label: '🏁 Поставить итог',
            effect: OUTCOME_EFFECT,
          },
        ],
        given: { refs: REFS },
        take: { who: STUDENT_USER, since: DONE_AT },
        data: {
          streamId: STREAM,
          studentId: STUDENT_RECORD,
          name: STUDENT_NAME,
          streamTitle: TITLE,
        },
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

    expect(cardOf(screen)).toMatchObject({
      case: { take: { who: STUDENT_USER } },
    });
    const taken = (cardOf(screen) as { case: { take: object } }).case.take;
    expect('since' in taken).toBe(false);
  });

  test('З-1. профиля студента нет — «Студент» в текстах, показ есть', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, ok([]));

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          title: `🏁 Студент ждёт итога: программа модуля в потоке «${TITLE}» пройдена`,
          notice: 'Студент ждёт итога — программа пройдена',
        },
        data: { name: 'Студент' },
      },
    });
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
    'З-1. $when — дела нет: карточки нет, экран открыт',
    async ({ answer }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentProgressUcDef, ok(answer));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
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
    'З-1. отказ чтения записи $error.code — дела нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentProgressUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
      expect(faultsOf(kit)).toEqual([]);
    },
  );

  test('З-1. refs не по схеме вида — дела нет, ничего не читают', async () => {
    const kit = kitOf({ studentId: 'не-uuid' });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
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
});

describe('дело «Пора поставить итог» — «🏁 Поставить итог»', () => {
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
