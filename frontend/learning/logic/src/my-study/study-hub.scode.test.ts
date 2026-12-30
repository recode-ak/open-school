import { describe, expect, test } from 'bun:test';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  ListOwnStudentsUcDef,
  type PauseState,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { movedTo, ReviewWorldPolis } from '@o-scl/fe-app/testing';
import { StudyHubScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  FINISHED_TREE,
  LearningWorld,
  lessonId,
  type OwnSeed,
  ownRecordId,
  projectId,
  refuse,
  stepId,
  streamId,
  subjectContext,
  treeAtStep,
  VIEWER,
  type WorldSession,
} from '../learning-world.test-kit';

// Код хаба учёбы: запись выбирает правило по порядку — `all` → список;
// `streamId` из записей → она; живых потоков два и больше → список; живая
// одна → она; запись одна → она; несколько без живой → список; записей нет →
// «не записан». Живые считаются по потокам (одна строка на поток). Записи — ответ
// `listOwnStudents` как есть: порядок и состав — правило домена, экран их не
// сортирует и не фильтрует, кроме одной строки на поток (первая встреченная —
// самая новая). Состояние — от домена: `left`, `studying`/`programDone`
// (живая; полный `module`), три исхода; `streamEnded` — отдельный признак
// «поток закрыт»; у ушедшего `left` — как ушёл, по признакам исхода записи
// (`StudyLeave`, `frontend/app`): признака нет — поля нет. Прогресс читается
// один раз — у выбранной записи. Тесты
// `пример <имя>:` сверяют загрузку с самим `examples.<имя>.data`; состояние
// записи считает `StudyRecordStates` (`frontend/app`), подпись строки списка —
// `StudyRecordMarks` (`study-record-marks.test.ts`), «ждёт итога» — домен:
// их сводку держат примеры.
//
// Занятие: блок `session` записи приходит ответом `listOwnStudents`
// на «сейчас» — окно возврата уже отсечено UC (у экрана часов нет, DOM-14);
// экран переносит блок в данные только у живой записи со шагом и выбирает
// кнопки занятия по нему. «Начать» и «Вернуть» ведут на текущий шаг в занятии
// (`studyStep`).
//
// Мир примеров (названия потоков — `TITLE`, дерево — `treeAtStep`):
//  sessionNone — запись потока 1 учится (шаг 4 текущий, 3/5), занятия нет, запись потока 2 ушла;
//  sessionOpen / sessionTimedOut / sessionLast / sessionReconstructed — одна запись
//                потока 1 (шаг 4 текущий, 3/5), занятие: идёт / закрыто таймером,
//                окно возврата открыто / закрыто самим / восстановлено;
//  paused      — одна запись потока 1 (шаг 4 текущий, 3/5) на паузе по 30 дек.;
//  noPauseLeft — одна запись потока 1 (шаг 4 текущий, 3/5), паузы не осталось;
//  pauseStudied — одна запись потока 1 (шаг 4 текущий, 3/5), паузу сегодня кончило занятие;
//  programDone — одна запись потока 1 учится, дерево пройдено (5/5), ждёт итога с 16 дек.;
//  advanced    — одна запись потока 1, исход «пройден», поток идёт;
//  notAdvanced — `streamId` потока 2 при живой записи потока 1 (исход, 4/5);
//  unfinished  — `streamId` потока 2 при живой записи потока 1 (исход, 2/5);
//  streamEnded — одна запись потока 1, исход «пройден», поток завершён;
//  left        — `streamId` потока 2: запись ушла сама (1/5); запись потока 1 — исход;
//  leftStopped — `streamId` потока 2: запись платформы «перестал учиться» (1/5); запись потока 1 — исход;
//  requested   — одна запись потока 1 — заявка, поданная 15 дек.;
//  leftAsking  — как left, и 15 дек. попросился обратно;
//  twoLive     — две живые записи (потоки 1 и 2), адрес пуст: список;
//  all         — четыре записи в порядке ответа: учится, пройден, не пройден, покинул учёбу;
//  empty       — записей нет;
//  withReviews — как sessionNone, плюс открытый круг отзывов о его учёбе:
//                данные `hasReviews: true` (у прочих примеров — false);
//  reviewsSilent — как sessionNone, но polis не ответил.
// «✍️ Написать отзывы» — дверь по `listRounds` (открытый круг, где субъект — он);
// polis не ответил — двери нет, а в данных признак.

const trace = requestTrace('r-act');

/** Открытый круг отзывов о его учёбе. */
const MY_ROUND = {
  streamId: streamId(1),
  subjectId: VIEWER,
  mentorId: testUuid('ментор'),
};

const S1 = streamId(1);
const S2 = streamId(2);
const S3 = streamId(3);

const TITLE: Readonly<Record<number, string>> = {
  1: 'Fullstack JavaScript — осень',
  2: 'Основы JavaScript — лето',
  3: 'React и SPA — весна',
  4: 'Node.js — зима',
};

/** Текущий шаг дерева `treeAtStep(n)` проекта 1 урока 1 (шаг 1). */
const STEP_1 = {
  projectId: projectId(1),
  lessonId: lessonId(1),
  stepId: stepId(1),
};

/** Текущий шаг дерева `treeAtStep(4)`: урок 2 проекта 1. */
const STEP_4 = {
  projectId: projectId(1),
  lessonId: lessonId(2),
  stepId: stepId(4),
};

/** Момент 2026-12-`day` `hh:mm` UTC. */
const at = (day: number, hours: number, minutes: number): number =>
  Date.UTC(2026, 11, day, hours, minutes);

/** Занятие идёт с 14:40 UTC (19:40 по Уралу). */
const SESSION_OPEN: WorldSession = {
  open: {
    startedAt: at(5, 14, 40),
    lastActionAt: at(5, 15, 10),
    idleMinutes: 60,
  },
};

/** Занятие закрыто таймером в 13:40 UTC; окно возврата — до 17:40 UTC (22:40 по Уралу). */
const SESSION_TIMED_OUT: WorldSession = {
  last: {
    startedAt: at(5, 12, 15),
    endedAt: at(5, 13, 40),
    closedBy: 'timeout',
    returned: false,
    durationMinutes: 85,
    steps: 4,
    idleMinutes: 60,
  },
  returnableUntil: at(5, 17, 40),
};

/** Занятие закрыто самим студентом вчера. */
const SESSION_SELF: WorldSession = {
  last: {
    startedAt: at(4, 9, 0),
    endedAt: at(4, 10, 25),
    closedBy: 'self',
    returned: false,
    durationMinutes: 85,
    steps: 4,
    idleMinutes: 60,
  },
};

/** Занятие восстановлено по отметкам шагов. */
const SESSION_RECONSTRUCTED: WorldSession = {
  last: {
    startedAt: Date.UTC(2026, 10, 20, 9, 0),
    endedAt: Date.UTC(2026, 10, 20, 10, 0),
    closedBy: 'reconstructed',
    returned: false,
    durationMinutes: 60,
    steps: 3,
    idleMinutes: 60,
  },
};

type Params = { streamId?: string; all?: boolean };

/** Своя запись потока `n` с названием из `TITLE`; поле `stream` поверх названия. */
const own = (seed: OwnSeed): OwnSeed => ({
  ...seed,
  ...(seed.stream === null
    ? {}
    : {
        stream: { title: TITLE[seed.n] ?? `Поток ${seed.n}`, ...seed.stream },
      }),
});

const worldOf = (...seeds: OwnSeed[]): LearningWorld => {
  const world = new LearningWorld();
  for (const seed of seeds) world.withOwn(own(seed));
  return world;
};

const open = (kit: RuntimeKit, params: Params = {}) =>
  kit.runtime.open(
    StudyHubScreenDef.at(params),
    RuntimeKit.options(subjectContext(VIEWER)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('хаб учёбы — примеры и загрузка', () => {
  type Load = {
    readonly name: string;
    readonly what: string;
    readonly params: Params;
    readonly state?: string;
    readonly world: () => LearningWorld;
  };

  /** По одной строке на пример: мир ветки правила и параметры, которые пример обязан нести. */
  const LOADS: readonly Load[] = [
    {
      name: 'sessionNone',
      what: 'учится, занятия нет, потоков несколько — живая сразу, блок занятия пуст',
      params: {},
      state: 'studying',
      world: () =>
        worldOf(
          { n: 1, tree: treeAtStep(4), session: {} },
          { n: 2, status: 'abandoned', tree: treeAtStep(2) },
        ),
    },
    {
      name: 'sessionOpen',
      what: 'занятие идёт — блок с открытым занятием как в ответе',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({ n: 1, tree: treeAtStep(4), session: SESSION_OPEN }),
    },
    {
      name: 'sessionTimedOut',
      what: 'закрыто по таймеру, срок возврата не истёк — блок с итогом и сроком',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({ n: 1, tree: treeAtStep(4), session: SESSION_TIMED_OUT }),
    },
    {
      name: 'sessionLast',
      what: 'последнее занятие закрыто самим — блок с итогом, возврата нет',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({ n: 1, tree: treeAtStep(4), session: SESSION_SELF }),
    },
    {
      name: 'sessionReconstructed',
      what: 'последнее занятие восстановлено — блок как в ответе, скрывает его вид',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({
          n: 1,
          tree: treeAtStep(4),
          session: SESSION_RECONSTRUCTED,
        }),
    },
    {
      name: 'waiting',
      what: 'зачислен, поток не начался — ни текущего шага, ни блока занятия',
      params: {},
      state: 'waiting',
      world: () =>
        worldOf({ n: 1, status: 'enrolled', tree: treeAtStep(1), session: {} }),
    },
    {
      name: 'programDone',
      what: 'программа пройдена, итога нет — без «Продолжить»',
      params: {},
      state: 'programDone',
      world: () =>
        worldOf({
          n: 1,
          tree: FINISHED_TREE,
          awaitsOutcomeSince: Date.UTC(2026, 11, 16, 6),
        }),
    },
    {
      name: 'advanced',
      what: 'итог «пройден», поток идёт — одна закрытая запись сразу',
      params: {},
      state: 'advanced',
      world: () => worldOf({ n: 1, status: 'advanced', tree: FINISHED_TREE }),
    },
    {
      name: 'notAdvanced',
      what: '«пройден, но не освоен» — запись выбрана адресом среди нескольких',
      params: { streamId: S2 },
      state: 'notAdvanced',
      world: () =>
        worldOf(
          { n: 1, tree: treeAtStep(2) },
          { n: 2, status: 'not_advanced', tree: treeAtStep(5) },
        ),
    },
    {
      name: 'unfinished',
      what: '«не пройден» — запись выбрана адресом среди нескольких',
      params: { streamId: S2 },
      state: 'unfinished',
      world: () =>
        worldOf(
          { n: 1, tree: treeAtStep(2) },
          { n: 2, status: 'unfinished', tree: treeAtStep(3) },
        ),
    },
    {
      name: 'streamEnded',
      what: 'итог есть, поток завершён — признак «поток завершён»',
      params: {},
      state: 'advanced',
      world: () =>
        worldOf({
          n: 1,
          status: 'advanced',
          tree: FINISHED_TREE,
          stream: { status: 'completed' },
        }),
    },
    {
      name: 'left',
      what: 'покинул учёбу сам — запись открыта адресом из списка',
      params: { streamId: S2 },
      state: 'left',
      world: () =>
        worldOf(
          { n: 1, status: 'advanced', tree: FINISHED_TREE },
          {
            n: 2,
            status: 'abandoned',
            tree: treeAtStep(2),
            signs: ['left_voluntarily'],
          },
        ),
    },
    {
      name: 'leftStopped',
      what: 'перестал учиться — запись открыта адресом из списка',
      params: { streamId: S2 },
      state: 'left',
      world: () =>
        worldOf(
          { n: 1, status: 'advanced', tree: FINISHED_TREE },
          {
            n: 2,
            status: 'abandoned',
            tree: treeAtStep(2),
            signs: ['stopped_studying'],
          },
        ),
    },
    {
      name: 'all',
      what: 'вся учёба — четыре строки в порядке ответа: учится, пройден, не пройден, покинул учёбу',
      params: { all: true },
      world: () =>
        worldOf(
          { n: 1, tree: treeAtStep(2) },
          { n: 2, status: 'advanced', tree: FINISHED_TREE },
          { n: 3, status: 'unfinished', tree: treeAtStep(3) },
          {
            n: 4,
            status: 'abandoned',
            tree: treeAtStep(2),
            signs: ['left_voluntarily'],
          },
        ),
    },
    {
      name: 'twoLive',
      what: 'две живые записи, адрес пуст — список из двух строк, а не первая запись',
      params: {},
      world: () =>
        worldOf({ n: 1, tree: treeAtStep(2) }, { n: 2, tree: treeAtStep(2) }),
    },
    {
      name: 'withReviews',
      what: 'открыт круг отзывов о его учёбе — данные hasReviews: true',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({ n: 1, tree: treeAtStep(4), session: {} }).withPolis(
          new ReviewWorldPolis().with(MY_ROUND),
        ),
    },
    {
      name: 'paused',
      what: 'учится и на паузе по 30 дек. — пауза записи с последним днём, продлить можно',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({
          n: 1,
          tree: treeAtStep(4),
          session: SESSION_SELF,
          pause: {
            current: {
              lastDay: '2026-12-30',
              until: Date.UTC(2026, 11, 30, 19),
              number: 1,
              extensions: 0,
            },
            count: 1,
            days: 14,
            termDays: 30,
            leftDays: 16,
            offer: 'extend',
          },
        }),
    },
    {
      name: 'pauseStudied',
      what: 'паузу по 30 дек. сегодня кончило занятие, оно завершено — продлить можно, её последний день для абзаца',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({
          n: 1,
          tree: treeAtStep(4),
          session: {
            last: {
              ...SESSION_SELF.last,
              startedAt: at(19, 9, 0),
              endedAt: at(19, 10, 25),
            },
          } as WorldSession,
          pause: {
            last: {
              lastDay: '2026-12-30',
              until: Date.UTC(2026, 11, 30, 19),
              endedAt: at(19, 9, 0),
              endedBy: 'study',
            },
            count: 1,
            days: 14,
            termDays: 30,
            leftDays: 16,
            offer: 'extend',
          },
        }),
    },
    {
      name: 'noPauseLeft',
      what: 'паузы в потоке брались до конца — срок потока для строки «не осталось», взять нельзя',
      params: {},
      state: 'studying',
      world: () =>
        worldOf({
          n: 1,
          tree: treeAtStep(4),
          session: {},
          pause: {
            count: 2,
            days: 30,
            termDays: 30,
            leftDays: 0,
            offer: 'none',
            noneReason: 'no_left',
          },
        }),
    },
    {
      name: 'requested',
      what: 'заявка ждёт решения — с какого дня ждёт: момент подачи (enrolledAt)',
      params: {},
      state: 'requested',
      world: () =>
        worldOf({
          n: 1,
          status: 'requested',
          enrolledAt: Date.UTC(2026, 11, 15, 6),
          progress: false,
        }),
    },
    {
      name: 'leftAsking',
      what: 'покинул учёбу и попросился обратно — с какого дня ждёт: момент просьбы',
      params: { streamId: S2 },
      state: 'left',
      world: () =>
        worldOf(
          { n: 1, status: 'advanced', tree: FINISHED_TREE },
          {
            n: 2,
            status: 'abandoned',
            tree: treeAtStep(2),
            signs: ['left_voluntarily'],
            returnAskedAt: Date.UTC(2026, 11, 15, 6),
          },
        ),
    },
    {
      name: 'empty',
      what: 'записей нет — ни записи, ни списка',
      params: {},
      world: () => new LearningWorld(),
    },
  ];

  /** Примеры экрана по имени: данные и параметры берём из самих примеров. */
  const examples: Record<string, { params: unknown; data: unknown }> =
    StudyHubScreenDef.examples;

  for (const load of LOADS) {
    test(`пример ${load.name}: ${load.what}`, async () => {
      const example = examples[load.name];
      expect(example).toBeDefined();
      expect(example?.params).toEqual(load.params);

      const screen = await open(load.world().kit(), load.params);

      expect(screen.view().data).toStrictEqual(example?.data);
      if (load.state !== undefined) {
        expect(screen.view().data).toMatchObject({
          record: { state: load.state },
        });
      }
    });
  }
});

describe('хаб учёбы — правило выбора записи', () => {
  test('записей несколько, живой нет, адрес пуст: список (данные как у примера all)', async () => {
    const kit = worldOf(
      { n: 1, status: 'advanced', tree: FINISHED_TREE },
      { n: 2, status: 'unfinished', tree: treeAtStep(3) },
    ).kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      records: [
        { streamId: S1, state: 'advanced' },
        { streamId: S2, state: 'unfinished' },
      ],
      hasMany: true,
    });
    expect(screen.view().data).not.toHaveProperty('record');
  });

  test('живая запись выбирается и тогда, когда ответ отдал её не первой', async () => {
    const kit = worldOf(
      { n: 1, status: 'advanced', tree: FINISHED_TREE },
      { n: 2, tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      record: { streamId: S2, state: 'studying' },
      hasMany: true,
    });
    expect(screen.view().data).not.toHaveProperty('records');
  });

  test('зачисленная, но не начавшая запись — тоже живая: открывается сразу', async () => {
    const kit = worldOf(
      { n: 1, status: 'advanced', tree: FINISHED_TREE },
      { n: 2, status: 'enrolled', tree: treeAtStep(1) },
    ).kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      record: { streamId: S2, state: 'waiting' },
    });
  });

  test('две живые и streamId одной из них: открыта запись этого потока, списка нет', async () => {
    const kit = worldOf(
      { n: 1, tree: treeAtStep(2) },
      { n: 2, tree: treeAtStep(4) },
    ).kit();

    const screen = await open(kit, { streamId: S2 });

    expect(screen.view().data).toMatchObject({
      record: { streamId: S2, state: 'studying' },
      hasMany: true,
    });
    expect(screen.view().data).not.toHaveProperty('records');
  });

  test('две живые и streamId не из записей человека: список, а не первая живая', async () => {
    const kit = worldOf(
      { n: 1, tree: treeAtStep(2) },
      { n: 2, tree: treeAtStep(4) },
    ).kit();

    const screen = await open(kit, { streamId: streamId(9) });

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      records: [{ streamId: S1 }, { streamId: S2 }],
      hasMany: true,
    });
    expect(screen.view().data).not.toHaveProperty('record');
  });

  test('две записи одного потока (старая и новая) двумя живыми не считаются: хаб открывает запись', async () => {
    const kit = worldOf(
      { n: 1, uuid: ownRecordId(101), tree: treeAtStep(2) },
      { n: 1, uuid: ownRecordId(102), tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ record: { streamId: S1 } });
    expect(screen.view().data).not.toHaveProperty('records');
  });

  test('all: true при живой записи — список, а не запись', async () => {
    const kit = worldOf(
      { n: 1, tree: treeAtStep(2) },
      { n: 2, status: 'abandoned', tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit, { all: true });

    expect(screen.view().data).toMatchObject({
      records: [{ streamId: S1 }, { streamId: S2 }],
    });
    expect(screen.view().data).not.toHaveProperty('record');
  });

  test('all и streamId вместе: список, адрес записи не нужен', async () => {
    const kit = worldOf(
      { n: 1, tree: treeAtStep(2) },
      { n: 2, status: 'abandoned', tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit, { all: true, streamId: S2 });

    expect(screen.view().data).toMatchObject({
      records: [{ streamId: S1 }, { streamId: S2 }],
    });
    expect(screen.view().data).not.toHaveProperty('record');
  });

  test('all: true и одна запись — список из одной строки, не запись', async () => {
    const kit = worldOf({
      n: 1,
      status: 'advanced',
      tree: FINISHED_TREE,
    }).kit();

    const screen = await open(kit, { all: true });

    expect(screen.view().data).toMatchObject({
      records: [{ streamId: S1, state: 'advanced' }],
      hasMany: false,
    });
    expect(screen.view().data).not.toHaveProperty('record');
  });

  test('streamId из записей выбирает её и при живой записи в другом потоке', async () => {
    const kit = worldOf(
      { n: 1, tree: treeAtStep(2) },
      { n: 2, status: 'abandoned', tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit, { streamId: S2 });

    expect(screen.view().data).toMatchObject({
      record: { streamId: S2, state: 'left' },
    });
  });

  test('streamId не из записей человека (чужой, старый): как без адреса — живая запись; отказа нет', async () => {
    const kit = worldOf({ n: 1, tree: treeAtStep(2) }).kit();

    const screen = await open(kit, { streamId: streamId(9) });

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      record: { streamId: S1, state: 'studying' },
    });
  });
});

describe('хаб учёбы — занятие: закрытое в другом потоке', () => {
  test.each([
    ['startSession', {}],
    ['resumeSession', SESSION_OPEN],
    ['returnSession', SESSION_TIMED_OUT],
  ] satisfies readonly [string, WorldSession][])(
    '«%s» с closedElsewhere в ответе: адрес шага несёт closedStreamId закрытого потока',
    async (action, session) => {
      const kit = worldOf({ n: 1, tree: treeAtStep(4), session })
        .withClosedElsewhere(S2)
        .kit();
      const screen = await open(kit);

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toEqual(
        movedTo('studyStep', {
          streamId: S1,
          ...STEP_4,
          closedStreamId: S2,
        }),
      );
    },
  );
});

describe('хаб учёбы — одна строка на поток', () => {
  /** Запись потока 1 дважды: новая (первая в ответе) — исход, прежняя — ушёл. */
  const twice = () =>
    worldOf(
      {
        n: 1,
        uuid: ownRecordId(101),
        status: 'advanced',
        tree: FINISHED_TREE,
      },
      {
        n: 1,
        uuid: ownRecordId(102),
        status: 'abandoned',
        tree: treeAtStep(2),
      },
    );

  test('повторная запись в тот же поток: в списке одна строка — самая новая (первая в ответе)', async () => {
    const screen = await open(twice().kit(), { all: true });

    expect(screen.view().data).toStrictEqual({
      records: [
        {
          streamId: S1,
          label: `✅ ${TITLE[1]} · Пройден`,
          state: 'advanced',
        },
      ],
      hasMany: false,
      hasReviews: false,
    });
  });

  test('повторная запись в тот же поток: хаб открывает самую новую, прогресс читается у неё', async () => {
    const kit = twice().kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      record: { streamId: S1, state: 'advanced' },
      hasMany: false,
    });
    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toEqual([{ studentId: ownRecordId(101) }]);
  });

  test('hasMany считается по потокам, а не по записям', async () => {
    const same = await open(twice().kit());
    const different = await open(
      worldOf(
        { n: 1, status: 'advanced', tree: FINISHED_TREE },
        { n: 2, status: 'abandoned', tree: treeAtStep(2) },
      ).kit(),
    );

    expect(same.view().data).toMatchObject({ hasMany: false });
    expect(different.view().data).toMatchObject({ hasMany: true });
  });
});

describe('хаб учёбы — порядок и состав списка = ответ listOwnStudents', () => {
  test('порядок строк тот же, что в ответе: экран не ставит живую первой и не сортирует по дате', async () => {
    const kit = worldOf(
      { n: 3, status: 'unfinished', enrolledAt: 1, tree: treeAtStep(3) },
      { n: 2, status: 'abandoned', enrolledAt: 9_000, tree: treeAtStep(2) },
      { n: 1, status: 'advanced', enrolledAt: 5_000, tree: FINISHED_TREE },
      { n: 4, tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit, { all: true });

    expect(screen.view().data).toMatchObject({
      records: [
        { streamId: S3 },
        { streamId: S2 },
        { streamId: S1 },
        { streamId: streamId(4) },
      ],
    });
  });
});

describe('хаб учёбы — состояние записи', () => {
  test('у исхода и ушедшего текущего шага в данных нет, хотя дерево его хранит', async () => {
    for (const status of ['abandoned', 'advanced'] as const) {
      const screen = await open(
        worldOf({ n: 1, status, tree: treeAtStep(2) }).kit(),
      );

      expect(screen.view().data).not.toHaveProperty('record.currentStep');
      expect(screen.view().data).toMatchObject({
        record: { module: { completed: 1, total: 5 } },
      });
    }
  });
});

describe('хаб учёбы — как ушёл (left)', () => {
  test.each([
    [['left_voluntarily'], 'self'],
    [['stopped_studying'], 'stopped'],
  ] as const)('ушедший с признаками %j: left — %s', async (signs, left) => {
    const screen = await open(
      worldOf({
        n: 1,
        status: 'abandoned',
        tree: treeAtStep(2),
        signs,
      }).kit(),
    );

    expect(screen.view().data).toMatchObject({
      record: { state: 'left', left },
    });
  });

  test('ушедший без признаков (прежняя запись без причины): поля left нет', async () => {
    const screen = await open(
      worldOf({ n: 1, status: 'abandoned', tree: treeAtStep(2) }).kit(),
    );

    expect(screen.view().data).toMatchObject({ record: { state: 'left' } });
    expect(screen.view().data).not.toHaveProperty('record.left');
  });

  test('у живой записи поля left нет, даже с признаком ухода', async () => {
    const screen = await open(
      worldOf({
        n: 1,
        tree: treeAtStep(2),
        signs: ['left_voluntarily'],
      }).kit(),
    );

    expect(screen.view().data).toMatchObject({
      record: { state: 'studying' },
    });
    expect(screen.view().data).not.toHaveProperty('record.left');
  });

  test('список: строки ушедших подписаны по признакам — покинул, перестал, без причины', async () => {
    const screen = await open(
      worldOf(
        {
          n: 1,
          status: 'abandoned',
          tree: treeAtStep(2),
          signs: ['left_voluntarily'],
        },
        {
          n: 2,
          status: 'abandoned',
          tree: treeAtStep(2),
          signs: ['stopped_studying'],
        },
        { n: 3, status: 'abandoned', tree: treeAtStep(2) },
      ).kit(),
      { all: true },
    );

    const { records } = screen.view().data as {
      records: readonly { label: string }[];
    };
    const tails = records.map((row) => row.label.split(' · ')[1]);
    expect(tails).toEqual([
      'Покинул учёбу',
      'Перестал учиться',
      'Учёба закончилась',
    ]);
  });
});

describe('хаб учёбы — «поток завершён» (streamEnded)', () => {
  test.each([
    ['completed', true],
    ['archived', true],
    ['active', false],
    ['enrollment', false],
  ] as const)(
    'исход, поток %s: признак «поток завершён» — только у completed и archived',
    async (streamStatus, ended) => {
      const kit = worldOf({
        n: 1,
        status: 'not_advanced',
        tree: treeAtStep(5),
        stream: { status: streamStatus },
      }).kit();

      const screen = await open(kit);

      expect(screen.view().data).toMatchObject({
        record: { state: 'notAdvanced', streamEnded: ended },
      });
    },
  );

  test('учится, поток завершён: streamEnded false — итога у записи ещё нет', async () => {
    const kit = worldOf({
      n: 1,
      status: 'active',
      tree: treeAtStep(2),
      stream: { status: 'completed' },
    }).kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      record: { state: 'studying', streamEnded: false },
    });
  });

  test('ушёл, поток завершён: streamEnded false — у ушедшего признака нет', async () => {
    const kit = worldOf({
      n: 1,
      status: 'abandoned',
      tree: treeAtStep(2),
      stream: { status: 'completed' },
    }).kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      record: { state: 'left', streamEnded: false },
    });
  });
});

describe('хаб учёбы — занятие: блок и данные', () => {
  test.each([
    ['ушёл', { n: 1, status: 'abandoned', tree: treeAtStep(3) }],
    [
      'учится, текущего шага нет (старые данные)',
      { n: 1, tree: { projects: [] } },
    ],
  ] satisfies readonly [string, OwnSeed][])(
    '%s: блока занятия нет, даже если ответ его прислал',
    async (_name, seed) => {
      const screen = await open(
        worldOf({ ...seed, session: SESSION_TIMED_OUT }).kit(),
      );

      expect(screen.view().data).not.toHaveProperty('record.session');
    },
  );
});

describe('хаб учёбы — занятие: доступные кнопки', () => {
  test('занятия нет: только «Начать занятие» — ни «Продолжить», ни «Завершить», ни «Вернуть»', async () => {
    const screen = await open(worldOf({ n: 1, tree: treeAtStep(4) }).kit());

    expect(actionNames(screen)).toContain('startSession');
    for (const name of ['resumeSession', 'endSession', 'returnSession']) {
      expect(actionNames(screen)).not.toContain(name);
    }
  });

  test('занятие идёт: «Продолжить занятие» и «Завершить занятие» — «Начать» и «Вернуть» нет', async () => {
    const screen = await open(
      worldOf({ n: 1, tree: treeAtStep(4), session: SESSION_OPEN }).kit(),
    );

    expect(actionNames(screen)).toContain('resumeSession');
    expect(actionNames(screen)).toContain('endSession');
    expect(actionNames(screen)).not.toContain('startSession');
    expect(actionNames(screen)).not.toContain('returnSession');
  });

  test('закрыто таймером, окно возврата открыто: «Начать занятие» и «Вернуть занятие»', async () => {
    const screen = await open(
      worldOf({
        n: 1,
        tree: treeAtStep(4),
        session: SESSION_TIMED_OUT,
      }).kit(),
    );

    expect(actionNames(screen)).toContain('startSession');
    expect(actionNames(screen)).toContain('returnSession');
    expect(actionNames(screen)).not.toContain('resumeSession');
    expect(actionNames(screen)).not.toContain('endSession');
  });

  test('закрыто таймером, а срока возврата в ответе нет (окно истекло на «сейчас»): «Вернуть» скрыта', async () => {
    const { returnableUntil: _, ...expired } = SESSION_TIMED_OUT;

    const screen = await open(
      worldOf({ n: 1, tree: treeAtStep(4), session: expired }).kit(),
    );

    expect(actionNames(screen)).toContain('startSession');
    expect(actionNames(screen)).not.toContain('returnSession');
  });

  test('зачислен, поток не начался: ни одной кнопки занятия; «Программа модуля» и «Поток» — есть', async () => {
    const screen = await open(
      worldOf({
        n: 1,
        status: 'enrolled',
        tree: treeAtStep(1),
        session: {},
      }).kit(),
    );

    for (const name of [
      'startSession',
      'resumeSession',
      'endSession',
      'returnSession',
    ]) {
      expect(actionNames(screen)).not.toContain(name);
    }
    expect(actionNames(screen)).toContain('toProgram');
    expect(actionNames(screen)).toContain('toStream');
  });
});

describe('хаб учёбы — занятие: действия', () => {
  const INPUT = { studentId: ownRecordId(1), streamId: S1 };

  const opened = async (session: WorldSession) => {
    const kit = worldOf({ n: 1, tree: treeAtStep(4), session }).kit();
    return { kit, screen: await open(kit) };
  };

  test('«Начать занятие» — StartSession с записью и потоком, переход на текущий шаг (проект, урок, шаг из дерева)', async () => {
    const { kit, screen } = await opened({});

    const outcome = await screen.act({
      action: 'startSession',
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'startSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual(movedTo('studyStep', { streamId: S1, ...STEP_4 }));
  });

  test('«Продолжить занятие» — тот же StartSession (идемпотентен, сбрасывает таймер), а не ContinueSession; переход на текущий шаг', async () => {
    const { kit, screen } = await opened(SESSION_OPEN);

    const outcome = await screen.act({
      action: 'resumeSession',
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'startSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(callsOf(kit, 'continueSession')).toEqual([]);
    expect(outcome).toEqual(movedTo('studyStep', { streamId: S1, ...STEP_4 }));
  });

  test('«Завершить занятие» — EndSession с записью и потоком, переход в хаб этого потока', async () => {
    const { kit, screen } = await opened(SESSION_OPEN);

    const outcome = await screen.act({
      action: 'endSession',
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'endSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual(movedTo('studyHub', { streamId: S1 }));
  });

  test('«Вернуть занятие» — ReturnSession с записью и потоком, переход на текущий шаг', async () => {
    const { kit, screen } = await opened(SESSION_TIMED_OUT);

    const outcome = await screen.act({
      action: 'returnSession',
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'returnSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual(movedTo('studyStep', { streamId: S1, ...STEP_4 }));
  });

  test('отказ действия занятия — исход refused с caught, перехода нет (ожидаемый отказ экрана, UI-15)', async () => {
    const error = StudentErrors.SESSION_NOT_OPEN;
    const kit = worldOf({ n: 1, tree: treeAtStep(4), session: SESSION_OPEN })
      .withSessionRefusal(error.make())
      .kit();
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'endSession',
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: error.code, caught: true },
    });
  });
});

describe('хаб учёбы — «📖 Программа модуля» и «📋 Поток»', () => {
  test('закрытая запись (ушёл): обе кнопки есть; переходы — программа и карточка потока', async () => {
    const screen = await open(
      worldOf({ n: 1, status: 'abandoned', tree: treeAtStep(2) }).kit(),
    );

    expect(actionNames(screen)).toContain('toProgram');
    expect(actionNames(screen)).toContain('toStream');
    expect(
      await screen.act({ action: 'toProgram', revision: 1, trace }),
    ).toEqual(movedTo('streamProgram', { streamId: S1 }));
    expect(
      await screen.act({ action: 'toStream', revision: 1, trace }),
    ).toEqual(movedTo('streamCard', { streamId: S1 }));
  });

  test('учится: «📋 Поток» нет — карточка потока через «Мой прогресс»; кнопка — у записи с итогом (путь к «Что дальше?»)', async () => {
    const studying = await open(worldOf({ n: 1, tree: treeAtStep(2) }).kit());
    const advanced = await open(
      worldOf({ n: 1, status: 'advanced', tree: FINISHED_TREE }).kit(),
    );

    expect(actionNames(studying)).toContain('toProgram');
    expect(actionNames(studying)).not.toContain('toStream');
    expect(actionNames(advanced)).toContain('toStream');
  });

  test('режим списка: ни «Программы», ни «Моего потока»', async () => {
    const screen = await open(
      worldOf(
        { n: 1, status: 'advanced', tree: FINISHED_TREE },
        { n: 2, status: 'abandoned', tree: treeAtStep(2) },
      ).kit(),
    );

    expect(actionNames(screen)).toContain('open');
    expect(actionNames(screen)).not.toContain('toProgram');
    expect(actionNames(screen)).not.toContain('toStream');
  });

  test('записей нет: ни «Программы», ни «Моего потока»', async () => {
    const screen = await open(new LearningWorld().kit());

    expect(actionNames(screen)).toContain('toStreams');
    expect(actionNames(screen)).not.toContain('toProgram');
    expect(actionNames(screen)).not.toContain('toStream');
  });
});

describe('хаб учёбы — «🗂 Мои потоки»', () => {
  test('запись и потоков больше одного: кнопка есть, переход — список всех', async () => {
    const screen = await open(
      worldOf(
        { n: 1, tree: treeAtStep(2) },
        { n: 2, status: 'abandoned', tree: treeAtStep(2) },
      ).kit(),
    );

    expect(actionNames(screen)).toContain('toAll');
    expect(await screen.act({ action: 'toAll', revision: 1, trace })).toEqual(
      movedTo('studyHub', { all: true }),
    );
  });

  test('поток один: кнопки нет', async () => {
    const screen = await open(worldOf({ n: 1, tree: treeAtStep(2) }).kit());

    expect(actionNames(screen)).toContain('toProgram');
    expect(actionNames(screen)).not.toContain('toAll');
  });

  test('режим списка и «записей нет»: кнопки нет', async () => {
    const list = await open(
      worldOf(
        { n: 1, status: 'advanced', tree: FINISHED_TREE },
        { n: 2, status: 'abandoned', tree: treeAtStep(2) },
      ).kit(),
    );
    const empty = await open(new LearningWorld().kit());

    expect(actionNames(list)).toContain('open');
    expect(actionNames(empty)).toContain('toStreams');
    expect(actionNames(list)).not.toContain('toAll');
    expect(actionNames(empty)).not.toContain('toAll');
  });
});

describe('хаб учёбы — список записей', () => {
  const list = () =>
    worldOf(
      { n: 1, status: 'advanced', tree: FINISHED_TREE },
      { n: 2, status: 'abandoned', tree: treeAtStep(2) },
    );

  test('строка списка — действие «открыть»; переход — хаб этой записи по streamId', async () => {
    const screen = await open(list().kit());

    expect(actionNames(screen)).toContain('open');
    expect(
      await screen.act({
        action: 'open',
        input: { streamId: S2 },
        revision: 1,
        trace,
      }),
    ).toEqual(movedTo('studyHub', { streamId: S2 }));
  });

  test('в режиме записи строки «открыть» нет', async () => {
    const screen = await open(worldOf({ n: 1, tree: treeAtStep(2) }).kit());

    expect(actionNames(screen)).toContain('toProgram');
    expect(actionNames(screen)).not.toContain('open');
  });

  test('«записей нет»: строки «открыть» нет', async () => {
    const screen = await open(new LearningWorld().kit());

    expect(actionNames(screen)).toContain('toStreams');
    expect(actionNames(screen)).not.toContain('open');
  });

  test('живая запись, в дереве пройдены все шаги: в списке строка остаётся «учится» — прогресс в режиме списка не читается', async () => {
    const kit = worldOf(
      { n: 1, tree: FINISHED_TREE },
      { n: 2, status: 'abandoned', tree: treeAtStep(2) },
    ).kit();

    const screen = await open(kit, { all: true });

    expect(screen.view().data).toMatchObject({
      records: [{ streamId: S1, state: 'studying' }, { streamId: S2 }],
    });
  });

  test('прогресс в режиме списка не читается: читается только список', async () => {
    const kit = list().kit();

    await open(kit);

    expect([...new Set(kit.ucs.names())].sort()).toEqual([
      'listOwnStudents',
      'listRounds',
    ]);
  });
});

describe('хаб учёбы — «📚 Потоки» и «↩️ Главное меню»', () => {
  test('запись, список: «Потоков» нет', async () => {
    const record = await open(worldOf({ n: 1, tree: treeAtStep(2) }).kit());
    const list = await open(
      worldOf(
        { n: 1, status: 'advanced', tree: FINISHED_TREE },
        { n: 2, status: 'abandoned', tree: treeAtStep(2) },
      ).kit(),
    );

    expect(actionNames(record)).toContain('toProgram');
    expect(actionNames(list)).toContain('open');
    expect(actionNames(record)).not.toContain('toStreams');
    expect(actionNames(list)).not.toContain('toStreams');
  });
});

describe('хаб учёбы — «📊 Мой прогресс»', () => {
  test('кнопка есть и ведёт на прогресс записи — запись берётся из данных', async () => {
    const screen = await open(worldOf({ n: 1, tree: treeAtStep(3) }).kit());

    expect(actionNames(screen)).toContain('toProgress');
    expect(
      await screen.act({ action: 'toProgress', revision: 1, trace }),
    ).toEqual(movedTo('studyProgress', { studentId: ownRecordId(1) }));
  });

  test('учится, а прогресс в ответе не прочитан: кнопка остаётся — отказ покажет сам экран прогресса', async () => {
    const screen = await open(worldOf({ n: 1, progress: false }).kit());

    expect(actionNames(screen)).toContain('toProgress');
  });

  test('режим списка и «записей нет»: кнопки нет', async () => {
    const list = await open(
      worldOf(
        { n: 1, status: 'advanced', tree: FINISHED_TREE },
        { n: 2, status: 'unfinished', tree: treeAtStep(3) },
      ).kit(),
    );
    const empty = await open(new LearningWorld().kit());

    expect(actionNames(list)).not.toContain('toProgress');
    expect(actionNames(empty)).not.toContain('toProgress');
  });
});

describe('хаб учёбы — граничные случаи и чтения', () => {
  test('ответ getStudentProgress без progress (потока нет): хаб открыт, module и currentStep нет', async () => {
    const kit = worldOf({ n: 1, progress: false }).kit();

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      record: { streamId: S1, state: 'studying' },
    });
    expect(screen.view().data).not.toHaveProperty('record.module');
    expect(screen.view().data).not.toHaveProperty('record.currentStep');
    expect(actionNames(screen)).not.toContain('resumeSession');
    expect(actionNames(screen)).not.toContain('startSession');
    expect(actionNames(screen)).toContain('toProgram');
  });

  test('названия потока в ответе нет: у записи нет title, хаб открыт', async () => {
    const kit = worldOf({
      n: 1,
      status: 'advanced',
      tree: FINISHED_TREE,
      stream: null,
    }).kit();

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      record: { state: 'advanced', streamEnded: false },
    });
    expect(screen.view().data).not.toHaveProperty('record.title');
  });

  test('запись: читаются список и прогресс выбранной записи — и только они; getStream не вызван', async () => {
    const kit = worldOf(
      { n: 1, tree: treeAtStep(2) },
      { n: 2, status: 'abandoned', tree: treeAtStep(2) },
    ).kit();

    await open(kit);

    expect([...new Set(kit.ucs.names())].sort()).toEqual(
      ['getStudentProgress', 'listOwnStudents', 'listRounds'].sort(),
    );
    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toEqual([{ studentId: ownRecordId(1) }]);
  });
});

describe('хаб учёбы — «✍️ Написать отзывы»', () => {
  const studying = () => worldOf({ n: 1, tree: treeAtStep(4), session: {} });

  const reviewsOf = (screen: Opened) =>
    (screen.view().data as { hasReviews?: boolean }).hasReviews;

  const told = (...rounds: Parameters<ReviewWorldPolis['with']>[0][]) =>
    rounds.reduce((polis, round) => polis.with(round), new ReviewWorldPolis());

  test('открыт круг о его учёбе: дверь видна; круги школы читаются один раз — свои и открытые', async () => {
    const kit = studying().withPolis(told(MY_ROUND)).kit();

    const screen = await open(kit);

    expect(reviewsOf(screen)).toBe(true);
    expect(actionNames(screen)).toContain('writeReviews');
    expect(callsOf(kit, 'listRounds').map((call) => call.input)).toEqual([
      {
        app: SCHOOL_APP,
        askedPersonId: VIEWER,
        open: true,
        offset: 0,
        limit: 50,
      },
    ]);
  });

  test.each([
    ['кругов нет', []],
    [
      'круг, где он ментор',
      [{ ...MY_ROUND, subjectId: testUuid('студент'), mentorId: VIEWER }],
    ],
    ['круг уже закрыт', [{ ...MY_ROUND, closedAt: Date.UTC(2026, 10, 27) }]],
    ['круг чужого приложения', [{ ...MY_ROUND, app: 'other-app' }]],
  ])('%s: двери нет, и это не молчание', async (_case, rounds) => {
    const screen = await open(
      studying()
        .withPolis(told(...rounds))
        .kit(),
    );

    expect(reviewsOf(screen)).toBe(false);
    expect(screen.view().data).not.toHaveProperty('reviewsSilent');
    expect(actionNames(screen)).not.toContain('writeReviews');
  });

  test('режим «список записей»: дверь есть, когда круг открыт', async () => {
    const screen = await open(
      worldOf(
        { n: 1, tree: treeAtStep(2) },
        { n: 2, status: 'abandoned', tree: treeAtStep(2) },
      )
        .withPolis(told(MY_ROUND))
        .kit(),
      { all: true },
    );

    expect(reviewsOf(screen)).toBe(true);
    expect(actionNames(screen)).toContain('writeReviews');
  });

  test('«не записан» (записей нет, а круг открыт): дверь есть', async () => {
    const screen = await open(
      new LearningWorld().withPolis(told(MY_ROUND)).kit(),
    );

    expect(reviewsOf(screen)).toBe(true);
    expect(actionNames(screen)).toContain('writeReviews');
  });

  test.each([
    ['запись', () => studying(), {}],
    ['список записей', () => studying(), { all: true }],
    ['записей нет', () => new LearningWorld(), {}],
  ] as const)(
    'polis не ответил, %s: двери нет, в данных признак, экран открыт',
    async (_case, world, params) => {
      const kit = world().withPolis(told(MY_ROUND)).kit();
      kit.ucs.answer(
        ListRoundsUcDef,
        refuse(CoreErrors.SERVER_INTERNAL.make()),
      );

      const screen = await open(kit, params);

      expect(screen.view()).toMatchObject({
        status: 'ready',
        data: { hasReviews: false, reviewsSilent: true },
      });
      expect(actionNames(screen)).not.toContain('writeReviews');
    },
  );

  test('отказ чтения записей по-прежнему закрывает экран; круги при этом не читаются', async () => {
    const kit = studying().withPolis(told(MY_ROUND)).kit();
    kit.ucs.answer(
      ListOwnStudentsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(callsOf(kit, 'listRounds')).toHaveLength(0);
  });

  test('«✍️ Написать отзывы» — хаб отзывов, первая страница', async () => {
    const screen = await open(studying().withPolis(told(MY_ROUND)).kit());

    expect(
      await screen.act({ action: 'writeReviews', revision: 1, trace }),
    ).toEqual(movedTo('reviewHub', { page: 0 }));
  });
});

describe('хаб учёбы — двери без параметров', () => {
  test.each([
    ['toStreams', movedTo('streamCatalog', {})],
    ['mainMenu', { kind: 'exited', exit: 'mainMenu' }],
  ] as const)('дверь «%s» → экран', async (action, expected) => {
    const screen = await open(new LearningWorld().kit());

    expect(await screen.act({ action, revision: 1, trace })).toEqual(expected);
  });
});

describe('хаб учёбы — пауза', () => {
  /** Пауза идёт по 30 дек. */
  const ONGOING: PauseState = {
    current: {
      lastDay: '2026-12-30',
      until: Date.UTC(2026, 11, 30, 19),
      number: 1,
      extensions: 0,
    },
    count: 1,
    days: 14,
    termDays: 30,
    leftDays: 16,
    offer: 'extend',
  };

  /** Паузы в потоке не осталось: все 30 дн. взяты. */
  const USED_UP: PauseState = {
    count: 2,
    days: 30,
    termDays: 30,
    leftDays: 0,
    offer: 'none',
    noneReason: 'no_left',
  };

  const openWith = async (pause?: PauseState, session: WorldSession = {}) => {
    const kit = worldOf({
      n: 1,
      tree: treeAtStep(4),
      session,
      ...(pause === undefined ? {} : { pause }),
    }).kit();
    return open(kit);
  };

  const pauseActions = (screen: Opened) =>
    actionNames(screen).filter((name) => name.toLowerCase().includes('pause'));

  test('паузы нет, взять можно — «⏸ Пауза» (pause); запись несёт offer new', async () => {
    const screen = await openWith();

    expect(pauseActions(screen)).toEqual(['pause']);
    expect(screen.view().data).toMatchObject({
      record: { pause: { offer: 'new' } },
    });
  });

  test('пауза идёт — «⏸ Продлить паузу» (extendPause), запись несёт последний день паузы', async () => {
    const screen = await openWith(ONGOING);

    expect(pauseActions(screen)).toEqual(['extendPause']);
    expect(screen.view().data).toMatchObject({
      record: { pause: { offer: 'extend', lastDay: '2026-12-30' } },
    });
  });

  test('паузы не осталось — кнопок паузы нет, запись несёт срок потока для строки «не осталось»', async () => {
    const screen = await openWith(USED_UP);

    expect(pauseActions(screen)).toEqual([]);
    expect(screen.view().data).toMatchObject({
      record: { pause: { offer: 'none', usedUp: 30 } },
    });
  });

  /** Пауза по 30 дек. кончилась сегодня: `endedBy` — чем. */
  const endedToday = (endedBy: 'term' | 'study'): PauseState => ({
    last: {
      lastDay: '2026-12-30',
      until: Date.UTC(2026, 11, 30, 19),
      endedAt: Date.UTC(2026, 11, 20, 6),
      endedBy,
    },
    count: 1,
    days: 14,
    termDays: 30,
    leftDays: 16,
    offer: 'extend',
  });

  test('паузу кончило занятие сегодня — «⏸ Продлить паузу», запись несёт её последний день для абзаца «закончилась занятием»; не на паузе', async () => {
    const screen = await openWith(endedToday('study'));

    expect(pauseActions(screen)).toEqual(['extendPause']);
    expect(screen.view().data).toMatchObject({
      record: { pause: { offer: 'extend', studied: '2026-12-30' } },
    });
    expect(
      (screen.view().data as { record: { pause: object } }).record.pause,
    ).not.toHaveProperty('lastDay');
  });

  test('день после паузы — «⏸ Продлить паузу» без абзаца «закончилась занятием» и без «на паузе»', async () => {
    const screen = await openWith(endedToday('term'));

    expect(pauseActions(screen)).toEqual(['extendPause']);
    expect(screen.view().data).toMatchObject({
      record: { pause: { offer: 'extend' } },
    });
    const pause = (screen.view().data as { record: { pause: object } }).record
      .pause;
    expect(pause).not.toHaveProperty('studied');
    expect(pause).not.toHaveProperty('lastDay');
  });

  test('идёт занятие — кнопок паузы нет', async () => {
    const screen = await openWith(undefined, SESSION_OPEN);

    expect(pauseActions(screen)).toEqual([]);
  });

  test.each([
    ['pause', undefined],
    ['extendPause', ONGOING],
  ] as const)('«%s» — экран срока паузы записи', async (action, pause) => {
    const screen = await openWith(pause);

    const outcome = await screen.act({ action, revision: 1, trace });

    expect(outcome).toEqual(
      movedTo('pauseTerm', { streamId: S1, studentId: ownRecordId(1) }),
    );
  });

  test.each([
    ['startSession', {}],
    ['returnSession', SESSION_TIMED_OUT],
  ] satisfies readonly [string, WorldSession][])(
    '«%s» кончил паузу — шаг занятия с заметкой «пауза закончилась»',
    async (action, session) => {
      const kit = worldOf({ n: 1, tree: treeAtStep(4), session })
        .withPauseEnded('2026-12-30')
        .kit();
      const screen = await open(kit);

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toMatchObject({
        kind: 'moved',
        note: '⏸ Пауза закончилась — с возвращением.',
      });
    },
  );
});
