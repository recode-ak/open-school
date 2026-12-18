import { describe, expect, test } from 'bun:test';
import type { Standing } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamCompareScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  type StudentSeed,
  StudentsWorld,
  students,
  studentUserOf,
} from '../streams-students-world.test-kit';
import {
  refuse,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../streams-world.test-kit';

// Код сравнения студентов потока: таблица текстом по всему показанному списку
// — строка «значок имя — N%» и заметка у тех, кому внимание нужнее (пауза,
// ждёт итога). Порядок, положение, процент и сводка — из одного чтения
// прогресса потока; сортирует код по полям ответа, стабильно, до страниц.
// Страница — 20 строк; смена сортировки и фильтра выбывших сбрасывает страницу.
// Прогресс студентов по одному не читается, имена — одним вызовом по
// пользователям страницы. Кнопок на студента нет. Сам расчёт сортировок —
// `StudentSort` (свой тест).

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const TITLE = 'Поток 1';
const PAGE_SIZE = 20;

type Sort = 'standing' | 'progress' | 'activity';

type Params = { sort?: Sort; showLeft?: boolean; page?: number };

type Data = {
  streamTitle: string;
  summary: { total: number; left: number };
  sort: Sort;
  students: {
    label: string;
    note?: { kind: string; days?: number };
  }[];
  legend: { mark: string; standing: string }[];
  page: number;
  pages: number;
};

const worldOf = (seeds: readonly StudentSeed[]) =>
  new StudentsWorld().withStream(streamOf(1)).withStudents(STREAM, seeds);

const open = (kit: RuntimeKit, params: Params = {}) =>
  kit.runtime.open(
    StreamCompareScreenDef.at({ streamId: STREAM, ...params }),
    RuntimeKit.options(subjectContext(VIEWER)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const act = (screen: Opened, action: string) =>
  screen.act({ action, revision: 1, trace });

/** Подписи строк страницы в порядке показа. */
const labelsOf = (screen: Opened) =>
  dataOf(screen).students.map((row) => row.label);

/** Значки легенды показанной страницы. */
const marksOf = (screen: Opened) =>
  dataOf(screen).legend.map((item) => item.mark);

/** Студент с именем: подпись строки читается как «значок имя — N%». */
const named = (
  name: string,
  standing: Standing,
  extra: Partial<StudentSeed> = {},
): StudentSeed => ({ standing, percent: 50, name, ...extra });

describe('сравнение — таблица', () => {
  test('строка — значок положения, имя из профиля и процент; профиля нет — «Студент»', async () => {
    const world = worldOf([
      named('Алия Ментор', 'critical', { percent: 12 }),
      named('Берик Студентов', 'awaiting_outcome', { percent: 100 }),
      { standing: 'on_track', percent: 70 },
    ]);

    const screen = await open(world.kit());

    expect(labelsOf(screen)).toEqual([
      '🛑 Алия Ментор — 12%',
      '⏳ Берик Студентов — 100%',
      '🏃 Студент — 70%',
    ]);
  });

  test('шапка: название потока и сводка по всему потоку, не по фильтру', async () => {
    const world = worldOf([...students(4, 'on_track'), ...students(2, 'left')]);

    const screen = await open(world.kit());

    expect(dataOf(screen).streamTitle).toBe(TITLE);
    expect(dataOf(screen).summary).toMatchObject({ total: 6, left: 2 });
  });

  test.each([
    [
      'долго без занятий',
      named('А', 'critical', { hours: 240 }),
      { kind: 'idle', days: 10 },
    ],
    [
      'без занятий',
      named('А', 'lagging', { hours: 96, lagReason: 'idle' }),
      { kind: 'idle', days: 4 },
    ],
    [
      'без занятий: дни — полные сутки домена, не из часов (4 сут 14 ч — 4, как на экране паузы)',
      named('А', 'lagging', { hours: 110, days: 4, lagReason: 'idle' }),
      { kind: 'idle', days: 4 },
    ],
    [
      'без занятий после паузы в простое',
      named('А', 'critical', { hours: 240, afterPause: true }),
      { kind: 'idle', days: 10, afterPause: true },
    ],
    [
      'на паузе — последний день паузы, без дней',
      named('А', 'paused', { hours: 240, pauseLastDay: '2026-05-27' }),
      { kind: 'paused', lastDay: '2026-05-27' },
    ],
    ['ждёт итога', named('А', 'awaiting_outcome'), { kind: 'awaitsOutcome' }],
  ] as const)('заметка у студента: %s', async (_, student, note) => {
    const screen = await open(worldOf([student]).kit());

    expect(dataOf(screen).students[0]?.note).toEqual(note);
  });

  test.each([
    [
      'темп ниже группы',
      named('А', 'lagging', { hours: 5, lagReason: 'pace' }),
    ],
    ['идёт в темпе', named('А', 'on_track', { hours: 300 })],
    ['сдал', named('А', 'passed', { hours: 300 })],
    ['не освоил', named('А', 'not_mastered', { hours: 300 })],
    ['не завершил', named('А', 'unfinished', { hours: 300 })],
    ['выбыл', named('А', 'left', { hours: 300 })],
  ] as const)('заметки нет: %s', async (_, student) => {
    const screen = await open(worldOf([student]).kit(), { showLeft: true });

    expect(dataOf(screen).students[0]).not.toHaveProperty('note');
  });
});

describe('сравнение — сортировки', () => {
  const shuffled = () =>
    worldOf([
      named('А', 'on_track', { percent: 30 }),
      named('Б', 'on_track', { percent: 80 }),
      named('В', 'on_track', { percent: 80 }),
      named('Г', 'on_track', { percent: 10 }),
    ]);

  test('по умолчанию — «по состоянию»: порядок домена, экран не сортирует', async () => {
    const screen = await open(shuffled().kit());

    expect(dataOf(screen).sort).toBe('standing');
    expect(labelsOf(screen)).toEqual([
      '🏃 А — 30%',
      '🏃 Б — 80%',
      '🏃 В — 80%',
      '🏃 Г — 10%',
    ]);
  });

  test('сортировка — по всему показанному списку, а не по странице: лучший с последней страницы идёт первым', async () => {
    const seeds = Array.from({ length: PAGE_SIZE + 5 }, (_, i) =>
      named(`С${i}`, 'on_track', { percent: i }),
    );

    const screen = await open(worldOf(seeds).kit(), { sort: 'progress' });

    expect(labelsOf(screen)[0]).toBe(
      `🏃 С${PAGE_SIZE + 4} — ${PAGE_SIZE + 4}%`,
    );
  });

  test('текущая сортировка скрыта, прочие доступны; без sort в адресе текущая — «по состоянию»', async () => {
    const byDefault = await open(shuffled().kit());
    const byProgress = await open(shuffled().kit(), { sort: 'progress' });

    expect(actionOf(byDefault, 'sortStanding')).toBeUndefined();
    expect(actionOf(byDefault, 'sortProgress')?.availability.kind).toBe(
      'available',
    );
    expect(actionOf(byDefault, 'sortActivity')?.availability.kind).toBe(
      'available',
    );
    expect(actionOf(byProgress, 'sortProgress')).toBeUndefined();
    expect(actionOf(byProgress, 'sortStanding')?.availability.kind).toBe(
      'available',
    );
  });

  test('выбор сортировки — адрес с ней, страница сброшена, фильтр выбывших остаётся; «по состоянию» — адрес без sort', async () => {
    const world = worldOf([
      ...students(45, 'on_track'),
      ...students(1, 'left'),
    ]);
    const screen = await open(world.kit(), {
      sort: 'progress',
      showLeft: true,
      page: 2,
    });

    const toActivity = await act(screen, 'sortActivity');
    const toStanding = await act(screen, 'sortStanding');

    expect(toActivity).toEqual(
      movedTo('streamCompare', {
        streamId: STREAM,
        sort: 'activity',
        showLeft: true,
      }),
    );
    expect(toStanding).toEqual(
      movedTo('streamCompare', { streamId: STREAM, showLeft: true }),
    );
  });
});

describe('сравнение — страницы', () => {
  const world = () => worldOf(students(45, 'on_track'));

  test('по 20 строк: страниц три, на последней остаток из пяти', async () => {
    const first = await open(world().kit());
    const last = await open(world().kit(), { page: 2 });

    expect(dataOf(first)).toMatchObject({ page: 0, pages: 3 });
    expect(dataOf(first).students).toHaveLength(PAGE_SIZE);
    expect(dataOf(last)).toMatchObject({ page: 2, pages: 3 });
    expect(dataOf(last).students).toHaveLength(5);
  });

  test('«◀️ Пред.» скрыта на первой странице, «След. ▶️» — на последней', async () => {
    const first = await open(world().kit());
    const last = await open(world().kit(), { page: 2 });

    expect(actionNames(first)).toContain('next');
    expect(actionNames(first)).not.toContain('prev');
    expect(actionNames(last)).toContain('prev');
    expect(actionNames(last)).not.toContain('next');
  });

  test('«След. ▶️» и «◀️ Пред.» — адрес соседней страницы с той же сортировкой и фильтром', async () => {
    const seeds = [...students(45, 'on_track'), ...students(1, 'left')];
    const screen = await open(worldOf(seeds).kit(), {
      sort: 'activity',
      showLeft: true,
      page: 1,
    });

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(
      movedTo('streamCompare', {
        streamId: STREAM,
        sort: 'activity',
        showLeft: true,
        page: 2,
      }),
    );
    expect(prev).toEqual(
      movedTo('streamCompare', {
        streamId: STREAM,
        sort: 'activity',
        showLeft: true,
      }),
    );
  });

  test('листание — от фактической страницы: адрес за концом, «◀️ Пред.» ведёт на предпоследнюю', async () => {
    const screen = await open(world().kit(), { page: 9 });

    const outcome = await act(screen, 'prev');

    expect(outcome).toEqual(
      movedTo('streamCompare', { streamId: STREAM, page: 1 }),
    );
  });
});

describe('сравнение — фильтр «выбывшие»', () => {
  const mixed = (): readonly StudentSeed[] => [
    named('А', 'on_track'),
    named('Б', 'awaiting_outcome'),
    named('В', 'passed'),
    named('Г', 'left'),
  ];

  test('по умолчанию скрыты только выбывшие: окончившие и ждущие итога в таблице всегда', async () => {
    const screen = await open(worldOf(mixed()).kit());

    expect(labelsOf(screen)).toHaveLength(3);
    expect(labelsOf(screen).join()).not.toContain('Г');
  });

  test('showLeft — выбывшие в таблице на своём месте порядка домена', async () => {
    const screen = await open(worldOf(mixed()).kit(), { showLeft: true });

    expect(labelsOf(screen)).toHaveLength(4);
    expect(labelsOf(screen)[3]).toContain('Г');
  });

  test('страниц считает показанный список: выбывшие скрыты — страниц меньше', async () => {
    const seeds = [...students(15, 'on_track'), ...students(10, 'left')];

    const hidden = await open(worldOf(seeds).kit());
    const shown = await open(worldOf(seeds).kit(), { showLeft: true });

    expect(dataOf(hidden)).toMatchObject({ page: 0, pages: 1 });
    expect(dataOf(shown)).toMatchObject({ page: 0, pages: 2 });
  });

  test('выбывшие есть, скрыты — «показать» есть, «скрыть» нет; показаны — наоборот', async () => {
    const hidden = await open(worldOf(mixed()).kit());
    const shown = await open(worldOf(mixed()).kit(), { showLeft: true });

    expect(actionNames(hidden)).toContain('showLeft');
    expect(actionNames(hidden)).not.toContain('hideLeft');
    expect(actionNames(shown)).toContain('hideLeft');
    expect(actionNames(shown)).not.toContain('showLeft');
  });

  test.each([false, true])(
    'выбывших нет (showLeft: %s) — переключателей нет',
    async (showLeft) => {
      const screen = await open(worldOf(students(3)).kit(), { showLeft });

      expect(actionNames(screen)).not.toContain('showLeft');
      expect(actionNames(screen)).not.toContain('hideLeft');
    },
  );

  test('«Показать выбывших» — адрес с showLeft и той же сортировкой, страница сброшена', async () => {
    const world = worldOf([
      ...students(45, 'on_track'),
      ...students(1, 'left'),
    ]);
    const screen = await open(world.kit(), { sort: 'progress', page: 2 });

    const outcome = await act(screen, 'showLeft');

    expect(outcome).toEqual(
      movedTo('streamCompare', {
        streamId: STREAM,
        sort: 'progress',
        showLeft: true,
      }),
    );
  });

  test('«Скрыть выбывших» — адрес без showLeft и page, сортировка остаётся', async () => {
    const world = worldOf([
      ...students(45, 'on_track'),
      ...students(1, 'left'),
    ]);
    const screen = await open(world.kit(), {
      sort: 'activity',
      showLeft: true,
      page: 1,
    });

    const outcome = await act(screen, 'hideLeft');

    expect(outcome).toEqual(
      movedTo('streamCompare', { streamId: STREAM, sort: 'activity' }),
    );
  });
});

describe('сравнение — легенда', () => {
  test('легенда следует за страницей: значок 🛑 со второй страницы на первой не показан', async () => {
    const world = worldOf([
      ...students(PAGE_SIZE, 'on_track'),
      named('Последний', 'critical'),
    ]);

    const first = await open(world.kit());
    const second = await open(world.kit(), { page: 1 });

    expect(marksOf(first)).toContain('🏃');
    expect(marksOf(first)).not.toContain('🛑');
    expect(marksOf(second)).toContain('🛑');
    expect(marksOf(second)).not.toContain('🏃');
  });
});

describe('сравнение — переходы и состояния', () => {
  test('«⬅️ К студентам» — карточка студентов этого потока; фильтр выбывших переходит с ней', async () => {
    const world = worldOf(students(3));
    const plain = await open(world.kit());
    const shown = await open(world.kit(), { showLeft: true });

    const toPlain = await act(plain, 'toStudents');
    const toShown = await act(shown, 'toStudents');

    expect(toPlain).toEqual(movedTo('studentCard', { streamId: STREAM }));
    expect(toShown).toEqual(
      movedTo('studentCard', { streamId: STREAM, showLeft: true }),
    );
  });

  test('студентов нет — имена не читаются, кнопок сортировки нет', async () => {
    const kit = worldOf([]).kit();

    const screen = await open(kit);

    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
    expect(actionNames(screen)).not.toContain('sortProgress');
    expect(actionNames(screen)).not.toContain('sortActivity');
  });

  test('все выбыли и скрыты — таблица пуста, а «Показать выбывших» есть', async () => {
    const screen = await open(worldOf(students(3, 'left')).kit());

    expect(dataOf(screen).students).toEqual([]);
    expect(dataOf(screen).summary).toMatchObject({ total: 3, left: 3 });
    expect(actionNames(screen)).toContain('showLeft');
  });

  test('отказ чтения имён не закрывает таблицу: строки с именем «Студент»', async () => {
    const kit = worldOf([named('Алия', 'on_track', { percent: 70 })]).kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(labelsOf(screen)).toEqual(['🏃 Студент — 70%']);
  });
});

describe('сравнение — число чтений', () => {
  test('студентов 25: поток и прогресс потока — по одному чтению, прогресс студентов и состав не читаются, имена — одним вызовом по странице', async () => {
    const kit = worldOf(students(25)).kit();

    const screen = await open(kit);

    expect(dataOf(screen).students).toHaveLength(PAGE_SIZE);
    expect(callsOf(kit, 'getStream')).toHaveLength(1);
    expect(callsOf(kit, 'getStreamProgress')).toHaveLength(1);
    expect(callsOf(kit, 'getStudentProgress')).toHaveLength(0);
    expect(callsOf(kit, 'getStreamMembers')).toHaveLength(0);
    expect(callsOf(kit, 'getUsersByIds')).toHaveLength(1);
  });

  test('имена читаются только у показанных строк: скрытые выбывшие и строки других страниц в запрос не попадают', async () => {
    const kit = worldOf([
      ...students(PAGE_SIZE + 3, 'on_track'),
      ...students(2, 'left'),
    ]).kit();

    await open(kit);

    const asked = callsOf(kit, 'getUsersByIds').flatMap(
      (call) => (call.input as { userIds: string[] }).userIds,
    );
    expect(asked).toHaveLength(PAGE_SIZE);
    expect(asked).not.toContain(studentUserOf(PAGE_SIZE));
    expect(asked).not.toContain(studentUserOf(PAGE_SIZE + 3));
  });
});
