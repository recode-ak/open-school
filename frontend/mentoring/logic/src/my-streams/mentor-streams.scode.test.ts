import { describe, expect, test } from 'bun:test';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import { movedTo, ReviewWorldPolis } from '@o-scl/fe-app/testing';
import { MentorStreamsScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  MentoringWorld,
  MODERATOR,
  OTHER_MENTOR,
  refuse,
  type SubjectRoles,
  streamId,
  streamOf,
  subjectContext,
} from '../mentoring-world.test-kit';

// Код экрана «Мои потоки»: потоки текущего человека — `listStreams` с его
// `mentorId` (D-72, DOM-18: отбор и порядок внутри статуса — дело домена, экран
// их не пересчитывает). Фильтр и страница — в адресе, канонический адрес без
// значений по умолчанию: фильтр `live` (набор и идёт, два чтения по статусу —
// набор раньше идущих) и первая страница. Прочие фильтры — одно чтение; `all` —
// без статуса. Страница — 8 строк, номер за концом — последняя. Текущий
// переключатель фильтра отключён. Экран открыт любому: чужих потоков в нём нет,
// потому что чтение отбирает по человеку, а не по роли. «➕ Создать поток» —
// показ по праву `StreamPolicy.rules.canCreate` (ментор школы; модератор без роли
// ментора не создаёт; защита — в `createStream`, D-UI-29). «✍️ Написать отзывы» —
// по открытому кругу отзывов, где человек ментор (`data.hasReviews`); polis не
// ответил — двери нет, а в данных признак `reviewsSilent`.

const trace = requestTrace('r-act');
const PAGE_SIZE = 8;

type Filter = 'live' | 'completed' | 'archived' | 'all';

type Params = { filter?: Filter; page?: number };

type Data = {
  hasReviews: boolean;
  filter: Filter;
  streams: { streamId: string; label: string }[];
  page: number;
  pages: number;
};

const FILTERS: Filter[] = ['live', 'completed', 'archived', 'all'];

const open = (
  kit: RuntimeKit,
  params: Params = {},
  subject: string = MENTOR,
  roles?: SubjectRoles,
) =>
  kit.runtime.open(
    MentorStreamsScreenDef.at(params),
    RuntimeKit.options(subjectContext(subject, roles)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const act = (screen: Opened, action: string, input?: object) =>
  screen.act({
    action,
    ...(input === undefined ? {} : { input }),
    revision: 1,
    trace,
  });

/** Потоки на странице, в порядке показа. */
const shownIds = (screen: Opened) =>
  dataOf(screen).streams.map((row) => row.streamId);

/** Идентификаторы потоков мира с номерами `from…to`. */
const ids = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => streamId(from + i));

/** Мир с четырьмя потоками ментора — по одному в каждом статусе. */
const mixed = () =>
  new MentoringWorld()
    .withStream(streamOf(1, { status: 'archived' }))
    .withStream(streamOf(2, { status: 'active' }))
    .withStream(streamOf(3, { status: 'completed' }))
    .withStream(streamOf(4, { status: 'enrollment' }));

describe('мои потоки — чтения', () => {
  test('по умолчанию — «набор и идёт»: два чтения с ментором-субъектом, сначала набор, потом идущие', async () => {
    const kit = mixed().kit();

    const screen = await open(kit);

    expect(callsOf(kit, 'listStreams').map((call) => call.input)).toEqual([
      { mentorId: MENTOR, status: 'enrollment' },
      { mentorId: MENTOR, status: 'active' },
    ]);
    expect(dataOf(screen).filter).toBe('live');
    expect(shownIds(screen)).toEqual([streamId(4), streamId(2)]);
  });

  test.each([
    ['completed', 3],
    ['archived', 1],
  ] as const)(
    'фильтр %s — одно чтение со статусом, в списке только такие потоки',
    async (filter, expected) => {
      const kit = mixed().kit();

      const screen = await open(kit, { filter });

      expect(callsOf(kit, 'listStreams').map((call) => call.input)).toEqual([
        { mentorId: MENTOR, status: filter },
      ]);
      expect(shownIds(screen)).toEqual([streamId(expected)]);
    },
  );

  test('фильтр all — одно чтение без статуса, порядок домена сохранён, экран не сортирует', async () => {
    const kit = mixed().kit();

    const screen = await open(kit, { filter: 'all' });

    const calls = callsOf(kit, 'listStreams');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.input).toEqual({ mentorId: MENTOR });
    expect(shownIds(screen)).toEqual(ids(1, 4));
  });

  test('читает тот, кто открыл: чтение идёт с его идентификатором, а не с идентификатором прежнего ментора', async () => {
    const kit = new MentoringWorld()
      .withStream(streamOf(1, { mentorId: OTHER_MENTOR }))
      .kit();

    const screen = await open(kit, {}, OTHER_MENTOR);

    expect(shownIds(screen)).toEqual([streamId(1)]);
    expect(
      callsOf(kit, 'listStreams').every(
        (call) =>
          (call.input as { mentorId: string }).mentorId === OTHER_MENTOR,
      ),
    ).toBe(true);
  });
});

describe('мои потоки — строки', () => {
  test('подпись строки — значок статуса потока и название: набор, идёт, завершён, в архиве', async () => {
    const screen = await open(mixed().kit(), { filter: 'all' });

    expect(dataOf(screen).streams).toEqual([
      { streamId: streamId(1), label: '⚫ Поток 1' },
      { streamId: streamId(2), label: '🔵 Поток 2' },
      { streamId: streamId(3), label: '🟢 Поток 3' },
      { streamId: streamId(4), label: '🟡 Поток 4' },
    ]);
  });
});

describe('мои потоки — страницы', () => {
  const world = () => new MentoringWorld().withStreams(20);

  test('по 8 строк: первая страница — потоки 1…8, страниц три', async () => {
    const screen = await open(world().kit());

    expect(shownIds(screen)).toEqual(ids(1, PAGE_SIZE));
    expect(dataOf(screen)).toMatchObject({ page: 0, pages: 3 });
  });

  test('«◀️ Пред.» скрыта на первой странице, «След. ▶️» — на последней (края — `PageWindow`, здесь проводка)', async () => {
    const first = await open(world().kit());
    const last = await open(world().kit(), { page: 2 });

    expect(actionNames(first)).toContain('next');
    expect(actionNames(first)).not.toContain('prev');
    expect(actionNames(last)).toContain('prev');
    expect(actionNames(last)).not.toContain('next');
  });

  test('«След. ▶️» и «◀️ Пред.» — адрес соседней страницы; канонический адрес без фильтра по умолчанию и без нулевой страницы', async () => {
    const screen = await open(world().kit(), { page: 1 });

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(movedTo('mentorStreams', { page: 2 }));
    expect(prev).toEqual(movedTo('mentorStreams', {}));
  });

  test('листание сохраняет фильтр', async () => {
    const completed = new MentoringWorld();
    for (let n = 1; n <= 20; n += 1) {
      completed.withStream(streamOf(n, { status: 'completed' }));
    }
    const screen = await open(completed.kit(), {
      filter: 'completed',
      page: 1,
    });

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(
      movedTo('mentorStreams', { filter: 'completed', page: 2 }),
    );
    expect(prev).toEqual(movedTo('mentorStreams', { filter: 'completed' }));
  });

  test('листание — от фактической страницы: адрес за концом, «◀️ Пред.» ведёт на предпоследнюю', async () => {
    const screen = await open(world().kit(), { page: 9 });

    const outcome = await act(screen, 'prev');

    expect(outcome).toEqual(movedTo('mentorStreams', { page: 1 }));
  });
});

describe('мои потоки — переключатели фильтра', () => {
  test.each(FILTERS)(
    'текущий фильтр %s скрыт, три остальных доступны',
    async (current) => {
      const screen = await open(mixed().kit(), { filter: current });

      for (const name of FILTERS) {
        expect(actionOf(screen, name)?.availability.kind).toBe(
          name === current ? undefined : 'available',
        );
      }
    },
  );

  test.each([
    ['completed', { filter: 'completed' }],
    ['archived', { filter: 'archived' }],
    ['all', { filter: 'all' }],
  ] as const)(
    'переключатель %s — адрес с фильтром, страница сброшена',
    async (action, params) => {
      const world = new MentoringWorld().withStreams(20);
      const screen = await open(world.kit(), { page: 2 });

      const outcome = await act(screen, action);

      expect(outcome).toEqual(movedTo('mentorStreams', params));
    },
  );

  test('возврат на «набор и идёт» — канонический адрес без фильтра', async () => {
    const screen = await open(mixed().kit(), { filter: 'archived' });

    const outcome = await act(screen, 'live');

    expect(outcome).toEqual(movedTo('mentorStreams', {}));
  });
});

describe('мои потоки — состояния и переходы', () => {
  test('потоков нет: список пуст, строки-действия нет', async () => {
    const screen = await open(new MentoringWorld().kit());

    expect(dataOf(screen).streams).toEqual([]);
    expect(dataOf(screen)).toMatchObject({ page: 0, pages: 1 });
    expect(actionNames(screen)).not.toContain('open');
  });

  test('строка — карточка этого потока', async () => {
    const screen = await open(mixed().kit(), { filter: 'all' });

    const outcome = await act(screen, 'open', { streamId: streamId(3) });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: streamId(3) }));
  });

  test('«➕ Создать поток» у ментора школы доступна', async () => {
    const screen = await open(mixed().kit());

    expect(actionOf(screen, 'create')?.availability.kind).toBe('available');
  });
});

describe('мои потоки — «➕ Создать поток» по праву создания', () => {
  test('право создания не выдано (человек без ролей школы): кнопки нет; остальные роли — `StreamPolicy.canCreate`', async () => {
    const screen = await open(mixed().kit(), {}, MODERATOR, {});

    expect(actionNames(screen)).not.toContain('create');
  });
});

describe('мои потоки — «✍️ Написать отзывы»', () => {
  /** Открытый круг: учёба студента у ментора мира. */
  const ROUND = {
    streamId: streamId(1),
    subjectId: MODERATOR,
    mentorId: MENTOR,
    classmateIds: [OTHER_MENTOR],
  };

  const worldWith = (...rounds: Parameters<ReviewWorldPolis['with']>[0][]) =>
    mixed().withPolis(
      rounds.reduce(
        (polis, round) => polis.with(round),
        new ReviewWorldPolis(),
      ),
    );

  test('открыт круг, где он ментор: дверь видна; круги школы читаются один раз — свои и открытые', async () => {
    const kit = worldWith(ROUND).kit();

    const screen = await open(kit);

    expect(dataOf(screen).hasReviews).toBe(true);
    expect(actionNames(screen)).toContain('writeReviews');
    expect(callsOf(kit, 'listRounds').map((call) => call.input)).toEqual([
      {
        app: SCHOOL_APP,
        askedPersonId: MENTOR,
        open: true,
        offset: 0,
        limit: 50,
      },
    ]);
  });

  test.each([
    ['кругов нет', []],
    [
      'круг о его собственной учёбе: он студент, а не ментор',
      [{ ...ROUND, subjectId: MENTOR, mentorId: OTHER_MENTOR }],
    ],
    ['круг уже закрыт', [{ ...ROUND, closedAt: Date.UTC(2026, 10, 27) }]],
    ['круг чужого приложения', [{ ...ROUND, app: 'other-app' }]],
  ])('%s: двери нет, и это не молчание', async (_case, rounds) => {
    const screen = await open(worldWith(...rounds).kit());

    expect(dataOf(screen).hasReviews).toBe(false);
    expect(dataOf(screen)).not.toHaveProperty('reviewsSilent');
    expect(actionNames(screen)).not.toContain('writeReviews');
  });

  test('polis не ответил: двери нет, в данных признак; список потоков на месте', async () => {
    const kit = worldWith(ROUND).kit();
    kit.ucs.answer(ListRoundsUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(screen.view()).toMatchObject({
      status: 'ready',
      data: { hasReviews: false, reviewsSilent: true },
    });
    expect(shownIds(screen)).toEqual([streamId(4), streamId(2)]);
    expect(actionNames(screen)).not.toContain('writeReviews');
  });

  test('«✍️ Написать отзывы» — хаб отзывов, первая страница', async () => {
    const screen = await open(worldWith(ROUND).kit());

    expect(await act(screen, 'writeReviews')).toEqual(
      movedTo('reviewHub', { page: 0 }),
    );
  });
});

describe('мои потоки — двери без параметров', () => {
  test.each([
    ['create', movedTo('streamModulePick', {})],
    ['mainMenu', { kind: 'exited', exit: 'mainMenu' }],
  ] as const)('дверь «%s» → экран', async (action, expected) => {
    const screen = await open(mixed().kit());

    expect(await act(screen, action)).toEqual(expected);
  });
});
