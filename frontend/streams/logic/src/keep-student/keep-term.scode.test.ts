import { describe, expect, test } from 'bun:test';
import {
  GetStudentIdleUcDef,
  KeepStudentUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { KeepTermScreenDef } from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { StreamsTestSet } from '../streams-test-set.test-kit';
import {
  MENTOR,
  refuse,
  streamId,
  subjectContext,
} from '../streams-world.test-kit';

// Экран «Оставить»: состояние дела — по чтению простоя (`getStudentIdle`,
// право — у домена), имя — профиль студента (нет или отказ — «Студент»).
// Дело ждёт — вопрос срока: неделя, две недели, «не напоминать» кнопками и
// свой срок сообщением (проверка — схема входа UC, ввод ждёт снова). Решение
// — `keepStudent`, выход с датой напоминания по зоне человека (мир —
// `Asia/Oral`) или без неё. Решать не нужно — строка состояния, кнопок
// решения нет; отказ решения с тем же смыслом перечитывает экран.

const STREAM = streamId(1);
const RECORD = '00000000-0000-4000-8000-0000000e0701';
const STUDENT = '00000000-0000-4000-8000-0000000a0701';
const NAME = 'Андрей Студентов';
const PARAMS = { streamId: STREAM, studentId: RECORD };
/** Напомнить с начала дня школы 27 дек. — 19:00 UTC 26 дек. (UTC+5). */
const UNTIL = Date.UTC(2026, 11, 26, 19);
const HINT = 'Такой срок не подходит — можно от одного дня до восьми недель.';
const DECISIONS = ['week', 'twoWeeks', 'silent', 'write'];

const trace = requestTrace('r-act');

/** Ответ `getStudentIdle`: 7-й день, дело ментору ждёт решения. */
const idleOf = (extra: Record<string, unknown> = {}) => ({
  studentId: RECORD,
  userId: STUDENT,
  streamId: STREAM,
  days: 7,
  stalled: true,
  idle: true,
  studentNoticedAt: Date.UTC(2026, 11, 10, 5),
  mentorNoticedAt: Date.UTC(2026, 11, 12, 5),
  progress: { completed: 3, total: 12 },
  next: {
    projectId: '00000000-0000-4000-8000-0000000f1001',
    lessonId: '00000000-0000-4000-8000-0000000f2001',
    stepId: '00000000-0000-4000-8000-0000000f3001',
    lessonTitle: 'Слои',
    lessonIndex: 2,
  },
  pause: NO_PAUSE,
  ...extra,
});

/** Мир: дело ждёт; после решения — оставлен (дело не ждёт). */
const kitOf = () => {
  const kit = new RuntimeKit(StreamsTestSet.codes());
  let kept = false;
  kit.ucs.answer(GetStudentIdleUcDef, () =>
    ok(
      kept
        ? idleOf({ idle: false, keep: { at: Date.UTC(2026, 11, 19, 5) } })
        : idleOf(),
    ),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    ok([
      {
        uuid: STUDENT,
        name: NAME,
        telegramId: 4_000_000_701,
        roles: ['GUEST'],
        createdAt: UNTIL,
        updatedAt: UNTIL,
        version: 1,
      },
    ]),
  );
  kit.ucs.answer(KeepStudentUcDef, ({ input }) => {
    kept = true;
    return ok(
      (input as { remindIn?: string }).remindIn === undefined
        ? {}
        : { until: UNTIL },
    );
  });
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    KeepTermScreenDef.at(PARAMS),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof KeepTermScreenDef>;

const actionsOf = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (screen: Opened, action: string, input?: unknown) =>
  screen.act({
    action,
    revision: 1,
    trace,
    ...(input === undefined ? {} : { input }),
  });

describe('экран «Оставить» — дело ждёт решения', () => {
  test('Э-1. дело ждёт: имя, состояние open, четыре действия решения; простой и профиль — по одному чтению', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(dataOf(screen)).toEqual({ name: NAME, state: 'open' });
    expect(actionsOf(screen)).toEqual(DECISIONS);
    expect(callsOf(kit, 'getStudentIdle')).toEqual([PARAMS]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [STUDENT] }]);
  });

  test.each([
    { action: 'week', remindIn: '1w' },
    { action: 'twoWeeks', remindIn: '2w' },
  ])(
    'Э-1. «$action» — keepStudent со сроком $remindIn, выход keptUntil с днём напоминания по зоне человека',
    async ({ action, remindIn }) => {
      const kit = kitOf();
      const screen = await open(kit);

      const outcome = await act(screen, action);

      expect(callsOf(kit, 'keepStudent')).toEqual([{ ...PARAMS, remindIn }]);
      expect(outcome).toEqual({
        kind: 'exited',
        exit: 'keptUntil',
        data: { name: NAME, date: '27 дек.' },
      });
    },
  );

  test('Э-1. день без точки в краткой дате («27 мая») — точка конца фразы одна, своя', async () => {
    const kit = kitOf();
    kit.ucs.answer(KeepStudentUcDef, () =>
      ok({ until: Date.UTC(2027, 4, 26, 19) }),
    );
    const screen = await open(kit);

    const outcome = await act(screen, 'week');

    expect(outcome).toEqual({
      kind: 'exited',
      exit: 'keptUntil',
      data: { name: NAME, date: '27 мая.' },
    });
  });

  test('Э-1. «🔕 Не напоминать» — keepStudent без срока, выход keptQuiet', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'silent');

    expect(callsOf(kit, 'keepStudent')).toEqual([PARAMS]);
    expect(outcome).toEqual({
      kind: 'exited',
      exit: 'keptQuiet',
      data: { name: NAME },
    });
  });

  test.each([
    { text: '12d', remindIn: '12d' },
    { text: ' 3W ', remindIn: '3W' },
  ])(
    'Э-2. свой срок «$text» — keepStudent со сроком без краёв, выход keptUntil',
    async ({ text, remindIn }) => {
      const kit = kitOf();
      const screen = await open(kit);

      const outcome = await act(screen, 'write', { remindIn: text });

      expect(callsOf(kit, 'keepStudent')).toEqual([{ ...PARAMS, remindIn }]);
      expect(outcome).toMatchObject({ kind: 'exited', exit: 'keptUntil' });
    },
  );

  test.each(['0d', '9w', '5', 'd5'])(
    'Э-4. свой срок «%s» — замечание у поля с подсказкой, UC не вызван, экран на месте',
    async (text) => {
      const kit = kitOf();
      const screen = await open(kit);

      const outcome = await act(screen, 'write', { remindIn: text });

      expect(outcome).toMatchObject({
        kind: 'rejected',
        issues: [{ field: 'remindIn', text: HINT }],
      });
      expect(callsOf(kit, 'keepStudent')).toEqual([]);
      expect(dataOf(screen).state).toBe('open');
    },
  );

  test.each([
    { when: 'профиля нет', answer: ok([]) },
    {
      when: 'отказ чтения профилей',
      answer: refuse(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])('Э-1. $when — «Студент» в данных и выходе', async ({ answer }) => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, answer);
    const screen = await open(kit);

    expect(dataOf(screen).name).toBe('Студент');
    expect(await act(screen, 'silent')).toEqual({
      kind: 'exited',
      exit: 'keptQuiet',
      data: { name: 'Студент' },
    });
  });
});

/** Студент сам взял паузу по 30 дек.: взятие сняло отметки простоя. */
const ON_PAUSE_IDLE = {
  idle: false,
  stalled: false,
  studentNoticedAt: undefined,
  mentorNoticedAt: undefined,
  pause: {
    ...NO_PAUSE,
    current: {
      lastDay: '2026-12-30',
      until: Date.UTC(2026, 11, 30, 19),
      number: 1,
      extensions: 0,
    },
    count: 1,
    days: 14,
    leftDays: 16,
    offer: 'extend',
  },
};

describe('экран «Оставить» — студент на паузе', () => {
  test('Э-6. пауза идёт — состояние paused с последним днём паузы, действий решения нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(ON_PAUSE_IDLE)));

    const screen = await open(kit);

    expect(dataOf(screen)).toEqual({
      name: NAME,
      state: 'paused',
      lastDay: '2026-12-30',
    });
    expect(actionsOf(screen)).toEqual([]);
  });

  test('Э-6. отказ решения ON_PAUSE — экран остаётся, перечитан: на паузе, без заметки', async () => {
    const kit = kitOf();
    kit.ucs.answer(KeepStudentUcDef, () => {
      kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(ON_PAUSE_IDLE)));
      return refuse(StudentErrors.ON_PAUSE.make({ lastDay: '2026-12-30' }));
    });
    const screen = await open(kit);

    const outcome = await act(screen, 'week');

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(dataOf(screen).state).toBe('paused');
    expect(actionsOf(screen)).toEqual([]);
  });
});

describe('экран «Оставить» — решать уже не нужно', () => {
  const awaits = {
    idle: false,
    stalled: false,
    progress: { completed: 12, total: 12 },
    next: undefined,
  };
  test.each([
    {
      state: 'resumed',
      idle: {
        idle: false,
        stalled: false,
        studentNoticedAt: undefined,
        mentorNoticedAt: undefined,
      },
    },
    {
      state: 'kept',
      idle: { idle: false, keep: { at: Date.UTC(2026, 11, 13, 5) } },
    },
    { state: 'awaitsOutcome', idle: awaits },
    { state: 'left', idle: { idle: false, stalled: false, next: undefined } },
    {
      state: 'left',
      idle: {
        idle: false,
        stalled: false,
        progress: { completed: 0, total: 0 },
        next: undefined,
      },
    },
  ])(
    'Э-3. простой — состояние $state, действий решения нет',
    async ({ state, idle }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(idle)));

      const screen = await open(kit);

      expect(dataOf(screen)).toEqual({ name: NAME, state });
      expect(actionsOf(screen)).toEqual([]);
    },
  );

  test.each<{ error: DomainError }>([
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'canSeeIdle',
        denyMessage: 'Простой видят студент и ментор потока',
      }),
    },
    { error: StudentErrors.NOT_FOUND.make() },
  ])(
    'Э-3. отказ чтения простоя $error.code — состояние left, действий решения нет',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStudentIdleUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(dataOf(screen)).toEqual({ name: 'Студент', state: 'left' });
      expect(actionsOf(screen)).toEqual([]);
    },
  );

  test('Э-3. прочий отказ чтения простоя — экран отказывает', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetStudentIdleUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
  });

  test.each<{
    error: DomainError;
    state: string;
    idle: Record<string, unknown>;
  }>([
    {
      error: StudentErrors.IDLE_RESUMED.make(),
      state: 'resumed',
      idle: {
        idle: false,
        stalled: false,
        studentNoticedAt: undefined,
        mentorNoticedAt: undefined,
      },
    },
    {
      error: StudentErrors.ALREADY_KEPT.make(),
      state: 'kept',
      idle: { idle: false, keep: { at: Date.UTC(2026, 11, 13, 5) } },
    },
    {
      error: StudentErrors.AWAITS_OUTCOME.make(),
      state: 'awaitsOutcome',
      idle: awaits,
    },
    {
      error: StudentErrors.NOT_STUDYING.make(),
      state: 'left',
      idle: { idle: false, stalled: false },
    },
    {
      error: StudentErrors.NOT_FOUND.make(),
      state: 'left',
      idle: { idle: false, stalled: false },
    },
  ])(
    'Э-5. отказ решения $error.code — экран остаётся, перечитан: состояние $state, без заметки',
    async ({ error, state, idle }) => {
      const kit = kitOf();
      kit.ucs.answer(KeepStudentUcDef, () => {
        kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(idle)));
        return refuse(error);
      });
      const screen = await open(kit);

      const outcome = await act(screen, 'week');

      expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
      expect<string>(dataOf(screen).state).toBe(state);
      expect(actionsOf(screen)).toEqual([]);
    },
  );
});
