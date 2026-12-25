import { describe, expect, test } from 'bun:test';
import {
  DropStudentUcDef,
  GetStreamUcDef,
  GetStudentIdleUcDef,
  type PauseEnds,
  type PauseState,
  StudentErrors,
  TakePauseUcDef,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { PauseTermScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { LearningTestSet } from '../learning-test-set.test-kit';
import {
  lessonId,
  projectId,
  refuse,
  STUDENT_RECORD,
  stepId,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../learning-world.test-kit';

// Экран срока паузы: вид — по `getStudentIdle.pause.offer` (`new`, `extend`,
// `none` с причиной), правило и даты — у домена (`ends`), экран только
// выбирает строки сроков: «Неделя» и «Две недели» — когда домен дал их день,
// «Остаток — N дн.» — когда остаток меньше двух недель и не неделя, или
// человек просил больше остатка (`over`). Срок строки или свой срок
// сообщением — `takePause`; конец, который видел человек (`seenUntil`), — только
// у идущей паузы. Итог — выход с днём паузы на хаб записи; ожидаемый отказ —
// тот же экран: больше остатка — с заметкой и кнопкой остатка, пауза уже
// изменилась — с заметкой, прочее — вид «не нужна».

const STREAM = streamId(1);
const PARAMS = { streamId: STREAM, studentId: STUDENT_RECORD };
const TITLE = 'Поток 1';
/** Конец идущей паузы: начало дня школы 24 дек. (UTC+5). */
const UNTIL = Date.UTC(2026, 11, 23, 19);
const NEXT = {
  projectId: projectId(1),
  lessonId: lessonId(2),
  stepId: stepId(4),
};

const trace = requestTrace('r-act');
const BAD_FORMAT =
  'Такой срок не подходит — напиши число и букву: d — дни, w — недели. Например, 10d — 10 дней, 2w — 2 недели. Можно от 1d, но не больше остатка паузы.';

/** Ответ `getStudentIdle` с паузой `pause` и днями сроков `ends`; `step: false` — текущего шага нет. */
const idleOf = (pause: PauseState, ends?: PauseEnds, step = true) => ({
  studentId: STUDENT_RECORD,
  userId: VIEWER,
  streamId: STREAM,
  days: 2,
  stalled: false,
  idle: false,
  progress: { completed: 3, total: 12 },
  ...(step ? { next: { ...NEXT, lessonTitle: 'Слои', lessonIndex: 2 } } : {}),
  pause,
  ...(ends === undefined ? {} : { ends }),
});

/** Пауза не идёт, взять можно; остаток `left` из 30. */
const fresh = (left = 30): PauseState => ({
  ...NO_PAUSE,
  leftDays: left,
  days: 30 - left,
  count: left === 30 ? 0 : 1,
});

/** Дни сроков от сегодня (17 дек.): по остатку — как отдаёт домен. */
const endsOf = (left: number): PauseEnds => ({
  ...(left >= 7 ? { week: '2026-12-23' } : {}),
  ...(left >= 14 ? { twoWeeks: '2026-12-30' } : {}),
  left: `2026-12-${String(16 + left).padStart(2, '0')}`,
});

const kitOf = (pause: PauseState, ends?: PauseEnds) => {
  const kit = new RuntimeKit(LearningTestSet.codes());
  kit.ucs.answer(GetStudentIdleUcDef, () => ok(idleOf(pause, ends)));
  kit.ucs.answer(GetStreamUcDef, () => ok(streamOf(1)));
  kit.ucs.answer(TakePauseUcDef, () =>
    ok({
      result: 'taken',
      mentor: 'none',
      until: UNTIL,
      lastDay: '2026-12-23',
    }),
  );
  kit.ucs.answer(DropStudentUcDef, () => ok({}));
  return kit;
};

const open = (kit: RuntimeKit, params: object = PARAMS) =>
  kit.runtime.open(
    PauseTermScreenDef.at(params as typeof PARAMS),
    RuntimeKit.options(subjectContext()),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof PauseTermScreenDef>;

const actionsOf = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('экран паузы — паузу взять можно', () => {
  test('остаток 30: вид new, сроки «Неделя» и «Две недели» ключами 7d и 14d, действия срока; простой и поток — по одному чтению', async () => {
    const kit = kitOf(fresh(), endsOf(30));

    const screen = await open(kit);

    const data = dataOf(screen);
    expect(data.view).toBe('new');
    expect(data.title).toBe(TITLE);
    expect(data.terms).toEqual([
      { key: '7d', label: 'Неделя', kind: 'week', lastDay: '2026-12-23' },
      {
        key: '14d',
        label: 'Две недели',
        kind: 'twoWeeks',
        lastDay: '2026-12-30',
      },
    ]);
    expect(actionsOf(screen)).toEqual(['term', 'write']);
    expect(callsOf(kit, 'getStudentIdle')).toEqual([PARAMS]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
  });

  test.each([
    { left: 14, keys: ['7d', '14d'] },
    { left: 9, keys: ['7d', '9d'] },
    { left: 7, keys: ['7d'] },
    { left: 5, keys: ['5d'] },
  ])(
    'остаток $left: строки сроков $keys — «Остаток» вместо скрытой кнопки, если он меньше двух недель и не неделя',
    async ({ left, keys }) => {
      const screen = await open(kitOf(fresh(left), endsOf(left)));

      expect(dataOf(screen).terms.map((term) => term.key)).toEqual([...keys]);
    },
  );

  test('строка остатка подписана «Остаток — N дн.»', async () => {
    const screen = await open(kitOf(fresh(9), endsOf(9)));

    expect(dataOf(screen).terms.at(-1)).toEqual({
      key: '9d',
      label: 'Остаток — 9 дн.',
      kind: 'left',
      lastDay: '2026-12-25',
    });
  });
});

/** Пауза идёт по 23 дек., остаток 23: продлить можно. */
const ONGOING: PauseState = {
  current: { lastDay: '2026-12-23', until: UNTIL, number: 1, extensions: 0 },
  count: 1,
  days: 7,
  termDays: 30,
  leftDays: 23,
  offer: 'extend',
};

/** Дни сроков от конца идущей паузы. */
const ONGOING_ENDS: PauseEnds = {
  week: '2026-12-30',
  twoWeeks: '2027-01-06',
  left: '2027-01-15',
};

const act = (screen: Opened, action: string, input?: unknown) =>
  screen.act({
    action,
    revision: 1,
    trace,
    ...(input === undefined ? {} : { input }),
  });

describe('экран паузы — решение', () => {
  test('взять: срок строки во вход takePause без seenUntil — паузы человек не видел', async () => {
    const kit = kitOf(fresh(), endsOf(30));
    const screen = await open(kit);

    await act(screen, 'term', { term: '7d' });

    expect(callsOf(kit, 'takePause')).toStrictEqual([
      { ...PARAMS, term: '7d' },
    ]);
  });

  test('на паузе: вид extend с последним днём, «Ещё неделя» и «Ещё две недели»; срок — с seenUntil конца идущей паузы', async () => {
    const kit = kitOf(ONGOING, ONGOING_ENDS);
    const screen = await open(kit);

    const data = dataOf(screen);
    expect(data.view).toBe('extend');
    expect(data.lastDay).toBe('2026-12-23');
    expect(data.terms.map((term) => term.label)).toEqual([
      'Ещё неделя',
      'Ещё две недели',
    ]);

    await act(screen, 'write', { term: ' 10d ' });

    expect(callsOf(kit, 'takePause')).toStrictEqual([
      { ...PARAMS, term: '10d', seenUntil: UNTIL },
    ]);
  });

  test('итог «взял» — выход taken с днём конца паузы и потоком записи: цель — хаб этого потока', async () => {
    const screen = await open(kitOf(fresh(), endsOf(30)));

    const outcome = await act(screen, 'term', { term: '7d' });

    expect(outcome).toEqual({
      kind: 'exited',
      exit: 'taken',
      data: { streamId: STREAM, date: '23 дек.' },
    });
  });

  test('итог «продлил» — выход extended; день без точки сокращения («27 мая») — точка своя', async () => {
    const kit = kitOf(ONGOING, ONGOING_ENDS);
    kit.ucs.answer(TakePauseUcDef, () =>
      ok({
        result: 'extended',
        mentor: 'none',
        until: UNTIL,
        lastDay: '2027-05-27',
      }),
    );
    const screen = await open(kit);

    const outcome = await act(screen, 'term', { term: '7d' });

    expect(callsOf(kit, 'takePause')).toStrictEqual([
      { ...PARAMS, term: '7d', seenUntil: UNTIL },
    ]);
    expect(outcome).toEqual({
      kind: 'exited',
      exit: 'extended',
      data: { streamId: STREAM, date: '27 мая.' },
    });
  });
});

/** Пауза по 23 дек. кончилась сроком — сегодня день после: продлить встык. */
const DAY_AFTER: PauseState = {
  last: {
    lastDay: '2026-12-23',
    until: UNTIL,
    endedAt: UNTIL,
    endedBy: 'term',
  },
  count: 1,
  days: 7,
  termDays: 30,
  leftDays: 23,
  offer: 'extend',
};

/** Конец паузы по 30 дек. — начало дня школы 31 дек. */
const STUDIED_UNTIL = Date.UTC(2026, 11, 30, 19);

/** Пауза по 30 дек. кончилась занятием сегодня (17 дек.): продлить или «как было». */
const STUDIED: PauseState = {
  last: {
    lastDay: '2026-12-30',
    until: STUDIED_UNTIL,
    endedAt: Date.UTC(2026, 11, 17, 6),
    endedBy: 'study',
  },
  count: 1,
  days: 7,
  termDays: 30,
  leftDays: 23,
  offer: 'extend',
};

describe('экран паузы — после конца паузы', () => {
  test('день после: вид extend по кончившейся сроком, «Ещё неделя» встык; срок — с seenUntil её конца, иначе домен отказал бы «пауза изменилась»', async () => {
    const kit = kitOf(DAY_AFTER, ONGOING_ENDS);
    const screen = await open(kit);

    const data = dataOf(screen);
    expect(data.view).toBe('extend');
    expect(data.ended).toBe('term');
    expect(data.lastDay).toBe('2026-12-23');
    expect(data.terms.map((term) => term.label)).toEqual([
      'Ещё неделя',
      'Ещё две недели',
    ]);

    await act(screen, 'term', { term: '7d' });

    expect(callsOf(kit, 'takePause')).toStrictEqual([
      { ...PARAMS, term: '7d', seenUntil: UNTIL },
    ]);
  });

  test('кончилась занятием сегодня: «Как было — по …» первой строкой, сроки «Неделя» и «Две недели» от сегодня; «как было» — вход asBefore с seenUntil её конца', async () => {
    const kit = kitOf(STUDIED, { ...endsOf(23), asBefore: '2026-12-30' });
    const screen = await open(kit);

    const data = dataOf(screen);
    expect(data.ended).toBe('study');
    expect(data.lastDay).toBe('2026-12-30');
    expect(data.terms).toEqual([
      {
        key: 'asBefore',
        label: 'Как было — по 30 дек.',
        kind: 'asBefore',
        lastDay: '2026-12-30',
      },
      { key: '7d', label: 'Неделя', kind: 'week', lastDay: '2026-12-23' },
      {
        key: '14d',
        label: 'Две недели',
        kind: 'twoWeeks',
        lastDay: '2026-12-30',
      },
    ]);

    await act(screen, 'term', { term: 'asBefore' });

    expect(callsOf(kit, 'takePause')).toStrictEqual([
      { ...PARAMS, term: 'asBefore', seenUntil: STUDIED_UNTIL },
    ]);
  });

  test('кончилась занятием, а «как было» не пройдёт (домен не дал дня) — строки нет', async () => {
    const screen = await open(kitOf(STUDIED, endsOf(23)));

    expect(dataOf(screen).terms.map((term) => term.key)).toEqual(['7d', '14d']);
  });
});

describe('экран паузы — счёт без пауз', () => {
  /** Простой с днями `days`, паузой в нём и предупреждением 17 дек. */
  const counted = (pause: PauseState, ends?: PauseEnds) => {
    const kit = kitOf(pause, ends);
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok({
        ...idleOf(pause, ends),
        days: 5,
        pauseInIdleLastDay: '2026-12-10',
        lapse: {
          warnAt: Date.UTC(2026, 11, 16, 19),
          warned: true,
          mentorAt: Date.UTC(2026, 11, 18, 19),
          recordAt: Date.UTC(2026, 11, 20, 19),
        },
      }),
    );
    return kit;
  };

  test('новая пауза в простое после прошлой: «Пауза была по …», дни в счёте, день предупреждения по зоне', async () => {
    const data = dataOf(await open(counted(fresh(23), endsOf(23))));

    expect(data.before).toBe('2026-12-10');
    expect(data.days).toBe(5);
    expect(data.warnedDay).toBe('2026-12-17');
  });

  test('без паузы в простое и предупреждения, студенту «Учёба стоит» пришло — только дни в счёте', async () => {
    const kit = kitOf(fresh(30), endsOf(30));
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok({
        ...idleOf(fresh(30), endsOf(30)),
        days: 3,
        studentNoticedAt: Date.UTC(2026, 11, 14, 5),
      }),
    );

    const data = dataOf(await open(kit));

    expect(data.days).toBe(3);
    expect('before' in data).toBe(false);
    expect('warnedDay' in data).toBe(false);
  });

  // П2: дни без занятий называем, когда «Учёба стоит» пришло студенту, была
  // пауза в этом простое или предупреждение; иначе пауза заранее — строка не нужна.
  test.each([
    {
      when: 'отметки нет, 2 дня (пауза заранее)',
      extra: {},
      days: 2,
      shown: false,
    },
    {
      when: 'отметки нет, 3 дня — отметки обхода нет: строка не нужна',
      extra: {},
      days: 3,
      shown: false,
    },
    {
      when: 'студенту «Учёба стоит» пришло (studentNoticedAt)',
      extra: { studentNoticedAt: Date.UTC(2026, 11, 14, 5) },
      days: 3,
      shown: true,
    },
    {
      when: 'была пауза в этом простое (pauseInIdleLastDay), 1 день',
      extra: { pauseInIdleLastDay: '2026-12-10' },
      days: 1,
      shown: true,
    },
    {
      when: 'было предупреждение (lapse.warned), 1 день',
      extra: {
        lapse: {
          warnAt: Date.UTC(2026, 11, 16, 19),
          warned: true,
          mentorAt: Date.UTC(2026, 11, 18, 19),
          recordAt: Date.UTC(2026, 11, 20, 19),
        },
      },
      days: 1,
      shown: true,
    },
    {
      when: 'предупреждение ещё не пришло (lapse.warned: false), отметки нет',
      extra: {
        lapse: {
          warnAt: Date.UTC(2026, 11, 20, 19),
          warned: false,
          mentorAt: Date.UTC(2026, 11, 22, 19),
          recordAt: Date.UTC(2026, 11, 24, 19),
        },
      },
      days: 2,
      shown: false,
    },
  ])(
    'строка дней: $when — days в данных: $shown',
    async ({ extra, days, shown }) => {
      const kit = kitOf(fresh(30), endsOf(30));
      kit.ucs.answer(GetStudentIdleUcDef, () =>
        ok({ ...idleOf(fresh(30), endsOf(30)), days, ...extra }),
      );

      const data = dataOf(await open(kit));

      expect('days' in data).toBe(shown);
      if (shown) expect(data.days).toBe(days);
    },
  );

  test('дней в счёте нет и предупреждения не было — строк счёта нет', async () => {
    const kit = kitOf(fresh(30), endsOf(30));
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok({
        ...idleOf(fresh(30), endsOf(30)),
        days: 0,
        lapse: {
          warnAt: UNTIL,
          warned: false,
          mentorAt: UNTIL,
          recordAt: UNTIL,
        },
      }),
    );

    const data = dataOf(await open(kit));

    expect('days' in data).toBe(false);
    expect('warnedDay' in data).toBe(false);
  });

  test('продление — строк счёта нет: их нет в образцах продления', async () => {
    const data = dataOf(await open(counted(ONGOING, ONGOING_ENDS)));

    expect('before' in data).toBe(false);
    expect('days' in data).toBe(false);
    expect('warnedDay' in data).toBe(false);
  });
});

/** Даты цепочки после паузы (К1): обходы 31 дек. и 4 янв. по зоне школы. */
const LAPSE_AFTER = {
  warnAt: Date.UTC(2026, 11, 30, 19),
  recordAt: Date.UTC(2027, 0, 3, 19),
};

describe('экран паузы — итог', () => {
  test.each([
    { result: 'taken', term: '7d', exit: 'taken' },
    { result: 'extended', term: '7d', exit: 'extended' },
    { result: 'extended', term: 'asBefore', exit: 'again' },
  ] as const)(
    '$result по сроку $term — выход $exit одной строкой; было предупреждение — $exit + Warned с датами цепочки после паузы',
    async ({ result, term, exit }) => {
      const quiet = kitOf(STUDIED, { ...endsOf(23), asBefore: '2026-12-30' });
      quiet.ucs.answer(TakePauseUcDef, () =>
        ok({
          result,
          mentor: 'none',
          until: STUDIED_UNTIL,
          lastDay: '2026-12-30',
        }),
      );
      const warned = kitOf(STUDIED, { ...endsOf(23), asBefore: '2026-12-30' });
      warned.ucs.answer(TakePauseUcDef, () =>
        ok({
          result,
          mentor: 'none',
          until: STUDIED_UNTIL,
          lastDay: '2026-12-30',
          lapseAfter: LAPSE_AFTER,
        }),
      );

      const single = await act(await open(quiet), 'term', { term });
      const twoLines = await act(await open(warned), 'term', { term });

      expect(single).toEqual({
        kind: 'exited',
        exit,
        data: { streamId: STREAM, date: '30 дек.' },
      });
      expect(twoLines).toEqual({
        kind: 'exited',
        exit: `${exit}Warned`,
        data: {
          streamId: STREAM,
          date: '30 дек.',
          warnAt: '31 дек.',
          recordAt: '4 янв.',
        },
      });
    },
  );
});

describe('экран паузы — ментор', () => {
  test.each([
    { result: 'taken', mentor: 'first', exit: 'takenTold' },
    { result: 'extended', mentor: 'first', exit: 'extendedTold' },
    { result: 'extended', mentor: 'moved', exit: 'extendedTold' },
  ] as const)(
    'ментору сообщат ($mentor) — $result: выход $exit со строкой ментора; было предупреждение — со строкой «📅» тоже',
    async ({ result, mentor, exit }) => {
      const answer = (lapseAfter?: typeof LAPSE_AFTER) => {
        const kit = kitOf(fresh(), endsOf(30));
        kit.ucs.answer(TakePauseUcDef, () =>
          ok({
            result,
            mentor,
            until: UNTIL,
            lastDay: '2026-12-23',
            ...(lapseAfter === undefined ? {} : { lapseAfter }),
          }),
        );
        return kit;
      };

      const single = await act(await open(answer()), 'term', { term: '7d' });
      const warned = await act(await open(answer(LAPSE_AFTER)), 'term', {
        term: '7d',
      });

      expect(single).toEqual({
        kind: 'exited',
        exit,
        data: { streamId: STREAM, date: '23 дек.' },
      });
      expect(warned).toEqual({
        kind: 'exited',
        exit: exit.replace('Told', 'WarnedTold'),
        data: {
          streamId: STREAM,
          date: '23 дек.',
          warnAt: '31 дек.',
          recordAt: '4 янв.',
        },
      });
    },
  );

  test('защита: «как было» — выход again без строки ментора, даже при mentor ≠ none (домен так не отвечает: дата прежняя, SC-7)', async () => {
    const kit = kitOf(STUDIED, { ...endsOf(23), asBefore: '2026-12-30' });
    kit.ucs.answer(TakePauseUcDef, () =>
      ok({
        result: 'extended',
        mentor: 'first',
        until: STUDIED_UNTIL,
        lastDay: '2026-12-30',
      }),
    );

    const outcome = await act(await open(kit), 'term', { term: 'asBefore' });

    expect(outcome).toMatchObject({ kind: 'exited', exit: 'again' });
  });

  test('взять: с какого дня паузы ментор получит сообщение — из чтения; сообщённого дня нет', async () => {
    const kit = kitOf(fresh(), endsOf(30));
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok({ ...idleOf(fresh(), endsOf(30)), mentorFromLastDay: '2026-12-25' }),
    );

    const data = dataOf(await open(kit));

    expect(data.mentorFromLastDay).toBe('2026-12-25');
    expect(data).not.toHaveProperty('mentorToldLastDay');
  });

  test('взять: ментору уже сообщено о простое (mentorNoticedAt) — mentorKnows: true; не сообщено — поля нет (П1)', async () => {
    const told = kitOf(fresh(), endsOf(30));
    told.ucs.answer(GetStudentIdleUcDef, () =>
      ok({
        ...idleOf(fresh(), endsOf(30)),
        mentorFromLastDay: '2026-12-17',
        mentorNoticedAt: Date.UTC(2026, 11, 12, 5),
      }),
    );

    expect(dataOf(await open(told)).mentorKnows).toBe(true);
    expect(dataOf(await open(kitOf(fresh(), endsOf(30))))).not.toHaveProperty(
      'mentorKnows',
    );
  });

  test('продлить сообщённую ментору паузу: оба дня из чтения', async () => {
    const kit = kitOf(ONGOING, ONGOING_ENDS);
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok({
        ...idleOf(ONGOING, ONGOING_ENDS),
        mentorFromLastDay: '2026-12-17',
        mentorToldLastDay: '2026-12-23',
      }),
    );

    const data = dataOf(await open(kit));

    expect(data.mentorFromLastDay).toBe('2026-12-17');
    expect(data.mentorToldLastDay).toBe('2026-12-23');
  });
});

describe('экран паузы — отказы', () => {
  test('свой срок больше остатка (3w при 18): тот же экран с over, заметка с остатком из отказа, кнопка остатка — рядом с неделей и двумя', async () => {
    const kit = kitOf(fresh(18), endsOf(18));
    kit.ucs.answer(TakePauseUcDef, () =>
      refuse(StudentErrors.PAUSE_TOO_LONG.make({ leftDays: 18 })),
    );
    const screen = await open(kit);

    const outcome = await act(screen, 'write', { term: '3w' });

    expect(outcome).toMatchObject({
      kind: 'moved',
      note: 'Такой срок не подходит — в потоке на паузу осталось 18 дн.',
    });
    const moved = await open(kit, { ...PARAMS, over: true });
    expect(dataOf(moved).terms.map((term) => term.key)).toEqual([
      '7d',
      '14d',
      '18d',
    ]);
  });

  test.each(['3 недели', '0d'])(
    'свой срок «%s» не по формату или меньше дня — вход отклонён с текстом формата, takePause не вызван',
    async (term) => {
      const kit = kitOf(fresh(), endsOf(30));
      const screen = await open(kit);

      const outcome = await act(screen, 'write', { term });

      expect(outcome).toMatchObject({
        kind: 'rejected',
        issues: [{ field: 'term', text: BAD_FORMAT }],
      });
      expect(callsOf(kit, 'takePause')).toEqual([]);
    },
  );

  test('пауза уже изменилась — экран перечитан с заметкой', async () => {
    const kit = kitOf(ONGOING, ONGOING_ENDS);
    kit.ucs.answer(TakePauseUcDef, () =>
      refuse(StudentErrors.PAUSE_CHANGED.make({ lastDay: '2026-12-30' })),
    );
    const screen = await open(kit);

    const outcome = await act(screen, 'term', { term: '7d' });

    expect(outcome).toMatchObject({
      kind: 'stayed',
      note: 'ℹ️ Пауза уже изменилась — экран обновлён.',
    });
  });

  test('идёт занятие — экран перечитан без заметки', async () => {
    const kit = kitOf(fresh(), endsOf(30));
    kit.ucs.answer(TakePauseUcDef, () =>
      refuse(StudentErrors.SESSION_RUNNING.make()),
    );
    const screen = await open(kit);

    const outcome = await act(screen, 'term', { term: '7d' });

    expect(outcome.kind).toBe('stayed');
    expect('note' in outcome).toBe(false);
  });
});

/** Пауза не нужна по причине `reason`; остаток 30, если паузы не нет. */
const none = (reason: NonNullable<PauseState['noneReason']>): PauseState => ({
  ...NO_PAUSE,
  offer: 'none',
  noneReason: reason,
  ...(reason === 'no_left' ? { leftDays: 0, days: 30, count: 2 } : {}),
});

describe('экран паузы — взять нельзя', () => {
  test.each([
    { reason: 'not_studying', actions: ['toStudy'] },
    { reason: 'not_started', actions: ['toStudy'] },
    { reason: 'awaits_outcome', actions: ['toStudy'] },
    { reason: 'session', actions: ['toStudy'] },
    { reason: 'no_left', actions: ['study', 'drop', 'toStudy'] },
  ] as const)(
    '$reason: вид none с причиной, сроков нет, действия $actions',
    async ({ reason, actions }) => {
      const screen = await open(kitOf(none(reason)));

      const data = dataOf(screen);
      expect(data.view).toBe('none');
      expect(data.reason).toBe(reason);
      expect(data.terms).toEqual([]);
      expect(actionsOf(screen)).toEqual([...actions]);
    },
  );

  test('паузы не осталось, текущего шага нет (программа закрыта деревом) — «К учёбе» нет', async () => {
    const kit = kitOf(none('no_left'));
    kit.ucs.answer(GetStudentIdleUcDef, () =>
      ok(idleOf(none('no_left'), undefined, false)),
    );
    const screen = await open(kit);

    expect(actionsOf(screen)).toEqual(['drop', 'toStudy']);
  });

  test('взять нельзя: «🎓 Моя учёба» — хаб записи этого потока', async () => {
    const screen = await open(kitOf(none('session')));

    const outcome = await act(screen, 'toStudy');

    expect(outcome).toMatchObject({
      kind: 'moved',
      address: {
        screen: 'openSchoolUi/learning/studyHub',
        params: { streamId: STREAM },
      },
    });
  });

  test('паузы не осталось: «К учёбе» — шаг занятия текущего шага потока', async () => {
    const screen = await open(kitOf(none('no_left')));

    const outcome = await act(screen, 'study');

    expect(outcome).toMatchObject({
      kind: 'moved',
      address: {
        screen: 'openSchoolUi/learning/studyStep',
        params: { streamId: STREAM, ...NEXT },
      },
    });
  });

  test('паузы не осталось: «Покинуть учёбу» — dropStudent записи, выход left с потоком', async () => {
    const kit = kitOf(none('no_left'));
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'drop',
      revision: 1,
      trace,
      confirmed: true,
    });

    expect(callsOf(kit, 'dropStudent')).toEqual([PARAMS]);
    expect(outcome).toEqual({
      kind: 'exited',
      exit: 'left',
      data: { streamId: STREAM, title: TITLE },
    });
  });

  test('«Покинуть учёбу», а учёба уже закончилась — экран перечитан, отказа нет', async () => {
    const kit = kitOf(none('no_left'));
    kit.ucs.answer(DropStudentUcDef, () =>
      refuse(StudentErrors.NOT_STUDYING.make()),
    );
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'drop',
      revision: 1,
      trace,
      confirmed: true,
    });

    expect(outcome.kind).toBe('stayed');
  });
});
