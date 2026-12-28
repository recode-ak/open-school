import { describe, expect, test } from 'bun:test';
import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { MyTasksScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { TEST_CASE_KIND } from '../tasks-test-set.test-kit';
import {
  ALIYA,
  BAUYRZHAN,
  caseTask,
  refuse,
  SINCE,
  TasksWorld,
} from '../tasks-world.test-kit';

// «Мои задачи» — экран сервисного модуля: задачи и фактическую страницу
// отдаёт `listMyTasks` (порядок и сужение страницы — правило домена, его
// тесты); карточку задачи приносит вклад владельца в место «вид задачи» — здесь
// условный вклад набора (`TasksTestSet`), показ и решения вкладов потоков и
// анкет держат их тесты кода вклада. Сервис по `take` вклада пишет «о ком»
// (по одному чтению `getUsersByIds` и
// `listClosedChannels` на экран) и «сколько ждёт» (календарные дни по
// зоне места); задача, на которую вклад ответил «задачи нет», не показывает и не
// считает; вид без вклада — карточка `other` с днями от открытия задачи.
// Тексты — снимки примеров.

const open = (kit: RuntimeKit, page?: number, timeZone = 'Asia/Oral') =>
  kit.runtime.open(
    MyTasksScreenDef.at(page === undefined ? {} : { page }),
    RuntimeKit.options({ timeZone }),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const trace = requestTrace('r-act');

const act = (screen: Opened, action: string) =>
  screen.act({ action, revision: 1, trace });

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof MyTasksScreenDef>;

const cardOf = (screen: Opened) => dataOf(screen).card;

/** Задача страницы — `caseId` показа вклада; задач нет или `other` — её вид. */
const shownCase = (screen: Opened) => {
  const card = cardOf(screen);
  return card?.kind === 'case'
    ? (card.case.data as { caseId: string }).caseId
    : card?.kind;
};

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

/** Три задачи об Алии, Бауыржане и Алии; ждут с `SINCE`; профили есть у обоих. */
const threeCases = () =>
  new TasksWorld()
    .withCase(1, { who: ALIYA, since: SINCE })
    .withCase(2, { who: BAUYRZHAN, since: SINCE })
    .withCase(3, { who: ALIYA, since: SINCE })
    .withPerson(ALIYA)
    .withPerson(BAUYRZHAN);

describe('«Мои задачи» — открытие', () => {
  test('задач нет — число 0, страница 0, карточки нет; люди и закрытые лички не читаются', async () => {
    const kit = new TasksWorld().kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({ total: 0, page: 0 });
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
    expect(callsOf(kit, 'listClosedChannels')).toEqual([]);
  });

  test('номер за краем — страница из ответа домена', async () => {
    const screen = await open(threeCases().kit(), 7);

    expect(screen.view().data).toMatchObject({ total: 3, page: 2 });
  });

  test('задача вида с вкладом — показ вклада с refs задачи, о ком и сколько ждёт; профили — одним чтением', async () => {
    const kit = threeCases().kit();

    const screen = await open(kit, 1);

    const task = caseTask(2, { who: BAUYRZHAN, since: SINCE });
    expect(screen.view().data).toStrictEqual({
      total: 3,
      page: 1,
      card: {
        kind: 'case',
        case: expect.objectContaining({
          key: TEST_CASE_KIND,
          given: { refs: task.refs },
          take: { who: BAUYRZHAN.userId, since: SINCE },
        }),
        about: {
          userId: BAUYRZHAN.userId,
          person: {
            uuid: BAUYRZHAN.userId,
            name: 'Бауыржан Ахметов',
            nick: 'baur_a',
          },
          directClosed: false,
        },
        waiting: { days: 3, since: SINCE },
      },
    });
    expect(callsOf(kit, 'listMyTasks')).toEqual([{ page: 1 }]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([
      { userIds: [BAUYRZHAN.userId] },
    ]);
    expect(callsOf(kit, 'listClosedChannels')).toEqual([
      { userIds: [BAUYRZHAN.userId] },
    ]);
  });

  test('две задачи одного вида — две задачи, у каждой свой показ', async () => {
    const screen = await open(threeCases().kit(), 2);

    expect(dataOf(screen).total).toBe(3);
    expect(shownCase(screen)).toBe(caseTask(3).key);
  });
});

describe('«Мои задачи» — о ком задача', () => {
  test.each([
    { who: ALIYA, page: 0, directClosed: false },
    { who: BAUYRZHAN, page: 1, directClosed: true },
  ])(
    'личный чат закрыт только у второго из двух: задача о человеке $who.name — directClosed $directClosed',
    async ({ who, page, directClosed }) => {
      const kit = threeCases().withClosedChannel(BAUYRZHAN).kit();

      const screen = await open(kit, page);

      expect(cardOf(screen)).toMatchObject({
        about: { userId: who.userId, directClosed },
      });
    },
  );

  test('отказ listClosedChannels — человек без пометки, экран открыт', async () => {
    const kit = new TasksWorld()
      .withCase(1, { who: ALIYA })
      .withPerson(ALIYA)
      .withClosedChannel(ALIYA)
      .kit();
    kit.ucs.answer(
      ListClosedChannelsUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toMatchObject({
      about: { person: { name: 'Алия Студентова' }, directClosed: false },
    });
    expect(kit.faults).toEqual([]);
  });

  test('профиля нет, а чат закрыт — о ком без человека, directClosed false', async () => {
    const screen = await open(
      new TasksWorld()
        .withCase(1, { who: ALIYA })
        .withClosedChannel(ALIYA)
        .kit(),
    );

    expect(cardOf(screen)).toMatchObject({
      about: { userId: ALIYA.userId, directClosed: false },
    });
    expect(cardOf(screen)).not.toHaveProperty('about.person');
  });

  test('чтение профилей отказало — о ком без человека, экран открыт', async () => {
    const kit = new TasksWorld()
      .withCase(1, { who: ALIYA })
      .withPerson(ALIYA)
      .withClosedChannel(ALIYA)
      .kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toMatchObject({
      about: { userId: ALIYA.userId, directClosed: false },
    });
    expect(cardOf(screen)).not.toHaveProperty('about.person');
  });

  test('задача о себе (без who и since) — ни о ком, ни сколько ждёт; люди и закрытые лички не читаются', async () => {
    const kit = new TasksWorld().withCase(1).withPerson(ALIYA).kit();

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({ kind: 'case' });
    expect(cardOf(screen)).not.toHaveProperty('about');
    expect(cardOf(screen)).not.toHaveProperty('waiting');
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
    expect(callsOf(kit, 'listClosedChannels')).toEqual([]);
  });

  test('о ком есть, момента нет — без «Ждёт»', async () => {
    const screen = await open(
      new TasksWorld().withCase(1, { who: ALIYA }).withPerson(ALIYA).kit(),
    );

    expect(cardOf(screen)).toHaveProperty('about');
    expect(cardOf(screen)).not.toHaveProperty('waiting');
  });

  test('момент есть, о ком нет — «Ждёт» без «о ком»', async () => {
    const screen = await open(
      new TasksWorld().withCase(1, { since: SINCE }).kit(),
    );

    expect(cardOf(screen)).toMatchObject({
      waiting: { days: 3, since: SINCE },
    });
    expect(cardOf(screen)).not.toHaveProperty('about');
  });
});

describe('«Мои задачи» — дни ожидания по зоне места', () => {
  // Начало — 23:30 по Уральску (18:30 UTC), сейчас — 00:30 следующего дня по
  // Уральску (19:30 UTC того же дня): в Уральске сутки сменились, в UTC — нет.
  const since = Date.UTC(2026, 11, 8, 18, 30);
  const now = Date.UTC(2026, 11, 8, 19, 30);

  test.each([
    ['Asia/Oral', 1],
    ['UTC', 0],
  ] as const)('зона %s — %i дн.', async (timeZone, days) => {
    const kit = new TasksWorld().withCase(1, { since }).kit(() => now);

    const screen = await open(kit, undefined, timeZone);

    expect(cardOf(screen)).toMatchObject({ waiting: { days, since } });
  });
});

describe('«Мои задачи» — вклад ответил «задачи нет»', () => {
  // Задача у владельца уже не ждёт (решена этим или чужим нажатием, анкета не в
  // работе), а задачу ещё не закрыла реакция владельца: экран её не
  // показывает и не считает — на её месте соседняя.
  test.each([
    {
      when: 'первое из трёх — на его месте следующее',
      world: new TasksWorld()
        .withCase(1, { gone: true })
        .withCase(2)
        .withCase(3),
      page: 0,
      expected: { total: 2, page: 0, shown: caseTask(2).key },
    },
    {
      when: 'последнее из трёх — на его месте предыдущее',
      world: new TasksWorld()
        .withCase(1)
        .withCase(2)
        .withCase(3, { gone: true }),
      page: 2,
      expected: { total: 2, page: 1, shown: caseTask(2).key },
    },
    {
      when: 'два подряд — оба не в счёте, на их месте следующее',
      world: new TasksWorld()
        .withCase(1, { gone: true })
        .withCase(2, { gone: true })
        .withCase(3),
      page: 0,
      expected: { total: 1, page: 0, shown: caseTask(3).key },
    },
    {
      when: 'единственная — задач нет',
      world: new TasksWorld().withCase(1, { gone: true }),
      page: 0,
      expected: { total: 0, page: 0, shown: undefined },
    },
  ] as const)('$when', async ({ world, page, expected }) => {
    const screen = await open(world.kit(), page);

    expect({
      total: dataOf(screen).total,
      page: dataOf(screen).page,
      shown: shownCase(screen),
    }).toEqual(expected);
  });
});

describe('«Мои задачи» — вклад не прочитал задачу', () => {
  test.each([
    {
      when: 'задача страницы',
      world: new TasksWorld().withCase(1, { refused: 'silent' }).withCase(2),
      page: 0,
    },
    {
      when: 'соседняя перед закрытой',
      world: new TasksWorld()
        .withCase(1, { refused: 'silent' })
        .withCase(2, { gone: true }),
      page: 1,
    },
  ])(
    'сервис молчит ($when) — его отказ: ни «задач нет», ни соседней, дефекта нет',
    async ({ world, page }) => {
      const kit = world.kit();

      const screen = await open(kit, page);

      expect(screen.view()).toMatchObject({
        status: 'refused',
        refusal: { code: 'SERVICE_UNAVAILABLE' },
      });
      expect(kit.faults).toEqual([]);
    },
  );

  test('прочий отказ чтения — дефект', async () => {
    const kit = new TasksWorld().withCase(1, { refused: 'broken' }).kit();

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(kit.faults.map(({ error }) => (error as Error).message)).toEqual([
      'testCase: отказ чтения SERVER_INTERNAL',
    ]);
  });
});

describe('«Мои задачи» — вида нет среди вкладов места', () => {
  test('карточка other с днями от открытия задачи, вклады не спрашивают', async () => {
    const kit = new TasksWorld()
      .withTask({ ...caseTask(1), kind: 'wish.somethingNew' })
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      total: 1,
      page: 0,
      card: { kind: 'other', waitingDays: 2 },
    });
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
    expect(callsOf(kit, 'listClosedChannels')).toEqual([]);
  });
});

describe('«Мои задачи» — какие действия видны', () => {
  test.each([
    {
      when: 'задач нет',
      world: new TasksWorld(),
      page: 0,
      names: ['mainMenu'],
    },
    {
      when: 'задача без вклада — без вариантов и профиля',
      world: new TasksWorld().withTask({ ...caseTask(1), kind: 'wish.other' }),
      page: 0,
      names: ['mainMenu'],
    },
    {
      when: 'первое из трёх — варианты вклада, «Профиль», без «Пред.»',
      world: threeCases(),
      page: 0,
      names: ['profile', 'next', 'mainMenu', 'testCase.open'],
    },
    {
      when: 'среднее из трёх — листание в обе стороны',
      world: threeCases(),
      page: 1,
      names: ['profile', 'prev', 'next', 'mainMenu', 'testCase.open'],
    },
    {
      when: 'последнее из трёх — без «След.»',
      world: threeCases(),
      page: 2,
      names: ['profile', 'prev', 'mainMenu', 'testCase.open'],
    },
    {
      when: 'профиля нет — без «Профиля»',
      world: new TasksWorld().withCase(1, { who: ALIYA }),
      page: 0,
      names: ['mainMenu', 'testCase.open'],
    },
    {
      when: 'задача о себе — без «Профиля»',
      world: new TasksWorld().withCase(1).withPerson(ALIYA),
      page: 0,
      names: ['mainMenu', 'testCase.open'],
    },
  ] as const)('$when', async ({ world, page, names }) => {
    const screen = await open(world.kit(), page);

    expect(actionNames(screen)).toEqual([...names]);
  });
});

describe('«Мои задачи» — двери', () => {
  test.each([
    ['profile', movedTo('profile', { userId: BAUYRZHAN.userId })],
    ['prev', movedTo('myTasks', { page: 0 })],
    ['next', movedTo('myTasks', { page: 2 })],
    ['mainMenu', { kind: 'exited', exit: 'mainMenu' }],
  ] as const)('«%s» → цель', async (action, expected) => {
    const screen = await open(threeCases().kit(), 1);

    expect(await act(screen, action)).toEqual(expected);
  });
});

describe('«Мои задачи» — по ссылке «▶️ К задаче» (вид и ключ задачи)', () => {
  const openAt = (kit: RuntimeKit, params: { kind?: string; key?: string }) =>
    kit.runtime.open(
      MyTasksScreenDef.at(params),
      RuntimeKit.options({ timeZone: 'Asia/Oral' }),
    );
  const third = caseTask(3);

  test('С-10. своя открытая задача — первое чтение с задачей, её карточка на её странице, счёт прежний', async () => {
    const kit = threeCases().kit();

    const screen = await openAt(kit, { kind: TEST_CASE_KIND, key: third.key });

    expect(callsOf(kit, 'listMyTasks')[0]).toEqual({
      page: 0,
      task: { kind: TEST_CASE_KIND, key: third.key },
    });
    expect(dataOf(screen)).toMatchObject({ total: 3, page: 2 });
    expect(shownCase(screen)).toBe(third.key);
  });

  test('С-11. задача найдена, вклад ответил «задачи нет» — соседняя карточка, ушедшее не в счёте', async () => {
    const kit = new TasksWorld()
      .withCase(1)
      .withCase(2, { gone: true })
      .withCase(3)
      .kit();

    const screen = await openAt(kit, {
      kind: TEST_CASE_KIND,
      key: caseTask(2).key,
    });

    expect(dataOf(screen)).toMatchObject({ total: 2, page: 1 });
    expect(shownCase(screen)).toBe(third.key);
  });

  test.each([
    { only: 'вид', params: { kind: TEST_CASE_KIND } },
    { only: 'ключ', params: { key: caseTask(3).key } },
  ])(
    'С-12. только $only — как без ключа: задача в чтение не идёт',
    async ({ params }) => {
      const kit = threeCases().kit();

      const screen = await openAt(kit, params);

      expect(callsOf(kit, 'listMyTasks')).toEqual([{ page: 0 }]);
      expect(shownCase(screen)).toBe(caseTask(1).key);
    },
  );

  test('С-13. задача не найдена (закрыта или чужая) — первая карточка', async () => {
    const screen = await openAt(threeCases().kit(), {
      kind: TEST_CASE_KIND,
      key: caseTask(9).key,
    });

    expect(dataOf(screen)).toMatchObject({ total: 3, page: 0 });
    expect(shownCase(screen)).toBe(caseTask(1).key);
  });

  test('С-13. задача не найдена и задач нет — «Ничего не ждёт»', async () => {
    const screen = await openAt(new TasksWorld().kit(), {
      kind: TEST_CASE_KIND,
      key: third.key,
    });

    expect(screen.view().data).toStrictEqual({ total: 0, page: 0 });
  });

  test.each([
    { action: 'prev', page: 1 },
    { action: 'next', page: 3 },
  ])(
    'С-14. «$action » с экрана по ключу — адрес по номеру, без вида и ключа',
    async ({ action, page }) => {
      const kit = new TasksWorld()
        .withCase(1)
        .withCase(2)
        .withCase(3)
        .withCase(4)
        .kit();
      const screen = await openAt(kit, {
        kind: TEST_CASE_KIND,
        key: third.key,
      });

      expect(await act(screen, action)).toEqual(movedTo('myTasks', { page }));
    },
  );
});
