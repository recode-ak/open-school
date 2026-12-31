import { describe, expect, test } from 'bun:test';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  GetUserStudyUcDef,
  ListStreamsUcDef,
  type Standing,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo, ReviewWorldPolis } from '@o-scl/fe-app/testing';
import { type NamedPersonVo, StudentCardScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  type StudentSeed,
  StudentsWorld,
  studentRecordOf,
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

// Код карточки студента, вход А «по потоку» (адрес без `userId`; вход Б — ниже,
// в разделе «вход Б»): метрики потока и один студент. Порядок,
// положение, процент и сводка — из одного чтения прогресса потока, экран их
// не пересчитывает и не сортирует (DOM-18); листание — по записи студента
// (`studentId` в адресе), а не по номеру: состав меняется, студент остаётся на
// месте. Прогресс читается только у одного студента — текущего, и только если
// запись есть в списке потока (адрес — недоверенные данные). Выбывшие скрыты,
// пока в адресе нет `showLeft`, но студент из адреса показан всегда. Видят все:
// различается только «🎯 Итог» — нужен признак `canManage` потока и невыбывший
// студент — и «↩️ Вернуть в поток»: нужен выбывший студент и признак
// `canReinstate` из `getStream` (управляет потоком и он идёт); признак «идёт»
// экран не выводит из статусов (D-72). Число отзывов о студенте за поток
// (`listPersonAnswers` в полисе потока: он — студент или соученик) экрана не
// закрывает: «📥 Отзывы» — только при числе больше нуля, polis не ответил — признак
// `reviewsSilent` вместо нуля. Темп —
// из карточки `getStudentProgress`, а не из строки списка потока.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const TITLE = 'Поток 1';

const ENROLLED = Date.UTC(2026, 8, 1, 10);
const GRADUATED = Date.UTC(2026, 11, 15, 10);

type Params = {
  streamId?: string;
  userId?: string;
  studentId?: string;
  showLeft?: boolean;
};

type Data = {
  entry: 'stream' | 'person';
  streamTitle?: string;
  statusLabel?: string;
  canManage: boolean;
  canReinstate: boolean;
  frame?: {
    since: number;
    lastStudyAt?: number;
    studyDays?: number;
    rhythm?: {
      periodWeeks: number;
      activeWeeks: number;
      longestStreak: number;
    };
  };
  otherAchievements?: string[];
  summary?: {
    total: number;
    studying: number;
    left: number;
    passed: number;
    notMastered: number;
    unfinished: number;
    awaitingOutcome: number;
    paused: number;
  };
  student?: {
    studentId: string;
    userId: string;
    streamId: string;
    enrolledAt: number;
    graduatedAt?: number;
    studyMs?: number;
    reviews: number;
    person?: NamedPersonVo;
    mark: string;
    state: string;
    status?: {
      kind: string;
      days?: number;
      from?: number;
      pauseLastDay?: string;
      lastDay?: string;
    };
    pauses?: { count: number; days: number; termDays: number };
    lastActivity?: { hours: number };
    signs?: string[];
    module: { completed: number; total: number };
    projects: { completed: number; total: number };
    currentProject?: { title: string; completed: number; total: number };
    currentLesson?: { title: string };
    medianMinutes?: number;
  };
  place?: {
    position: { index: number; total: number };
    prevId?: string;
    nextId?: string;
  };
};

/** Мир с потоком 1 и студентами `seeds` в порядке ответа домена; `canManage`, `canReinstate`, `canDecideRequests` — признаки из `getStream`. */
const worldOf = (
  seeds: readonly StudentSeed[],
  canManage = false,
  canReinstate = false,
  canDecideRequests = false,
) =>
  new StudentsWorld()
    .withStream(streamOf(1, { canManage, canReinstate, canDecideRequests }))
    .withStudents(STREAM, seeds);

const openAt = (kit: RuntimeKit, params: Params) =>
  kit.runtime.open(
    StudentCardScreenDef.at(params),
    RuntimeKit.options(subjectContext(VIEWER)),
  );

/** Одно чтение числа отзывов о студенте: первая запись, нужен только `total`. */
const reviewsAsked = (personId: string, stream: string) => ({
  personIds: [personId],
  polisIds: [streamPolisOf(stream)],
  asCodes: ['student', 'classmate'],
  offset: 0,
  limit: 50,
});

/** Вход А: поток 1 и необязательные студент и фильтр. */
const open = (kit: RuntimeKit, params: Params = {}) =>
  openAt(kit, { streamId: STREAM, ...params });

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const act = (screen: Opened, action: string) =>
  screen.act({ action, revision: 1, trace });

/** Запись показанного студента. */
const shownId = (screen: Opened) => dataOf(screen).student?.studentId;

const record = studentRecordOf;

/** Студент в положении `standing`: процент 50, прочее — из `extra`. */
const seed = (
  standing: Standing,
  extra: Partial<StudentSeed> = {},
): StudentSeed => ({ standing, percent: 50, ...extra });

describe('карточка студента, вход А — шапка и выбор студента', () => {
  test('без студента в адресе показан первый по порядку домена; название потока и сводка — по всему потоку', async () => {
    const seeds: StudentSeed[] = [
      ...students(25, 'on_track'),
      ...students(2, 'awaiting_outcome'),
      ...students(1, 'paused'),
      ...students(3, 'left'),
      ...students(1, 'passed'),
      ...students(1, 'not_mastered'),
      ...students(1, 'unfinished'),
    ];
    const screen = await open(worldOf(seeds).kit());

    expect(dataOf(screen).streamTitle).toBe(TITLE);
    expect(dataOf(screen).summary).toEqual({
      total: 34,
      studying: 28,
      left: 3,
      passed: 1,
      notMastered: 1,
      unfinished: 1,
      awaitingOutcome: 2,
      paused: 1,
    });
    expect(shownId(screen)).toBe(record(0));
  });

  test('статус потока — подпись карточки потока: значок и словами', async () => {
    const kit = new StudentsWorld()
      .withStream(streamOf(1, { status: 'active' }))
      .withStudents(STREAM, students(1, 'on_track'))
      .kit();

    expect(dataOf(await open(kit)).statusLabel).toBe('🔵 Идёт обучение');
  });

  test('порядок листания — как в ответе домена: экран не сортирует, все 8 положений в обратном порядке внимания', async () => {
    const all: readonly Standing[] = [
      'left',
      'unfinished',
      'not_mastered',
      'passed',
      'on_track',
      'lagging',
      'awaiting_outcome',
      'critical',
    ];
    const seeds = all.map((standing, i) => seed(standing, { percent: i * 10 }));

    const screen = await open(worldOf(seeds).kit(), {
      studentId: record(0),
      showLeft: true,
    });

    expect(dataOf(screen).place).toEqual({
      position: { index: 0, total: 8 },
      nextId: record(1),
    });
  });

  test('адрес держит студента при смене состава: добавили студента впереди — тот же студент, позиция новая', async () => {
    const before = worldOf([
      seed('on_track', { no: 1 }),
      seed('on_track', { no: 2 }),
    ]);
    const after = worldOf([
      seed('on_track', { no: 0 }),
      seed('on_track', { no: 1 }),
      seed('on_track', { no: 2 }),
    ]);

    const was = await open(before.kit(), { studentId: record(2) });
    const now = await open(after.kit(), { studentId: record(2) });

    expect(shownId(was)).toBe(record(2));
    expect(dataOf(was).place?.position).toEqual({ index: 1, total: 2 });
    expect(shownId(now)).toBe(record(2));
    expect(dataOf(now).place?.position).toEqual({ index: 2, total: 3 });
    expect(dataOf(now).place?.prevId).toBe(record(1));
  });
});

describe('карточка студента, вход А — блок студента', () => {
  test('блок строится по полям прогресса: человек, значок, состояние, статус, модуль, проекты, проект, урок, темп из карточки студента', async () => {
    const world = worldOf([
      seed('lagging', {
        percent: 35,
        name: 'Дана Вымышленная',
        hours: 100,
        lagReason: 'idle',
        median: 7,
        detail: {
          module: { completed: 7, total: 20 },
          projects: { completed: 2, total: 5 },
          project: { title: 'Проект 2: Функции', completed: 3, total: 8 },
          lesson: 'Урок 4: Замыкания',
        },
      }),
    ]);

    const screen = await open(world.kit());

    expect(dataOf(screen).student).toMatchObject({
      studentId: record(0),
      person: { uuid: studentUserOf(0), name: 'Дана Вымышленная' },
      userId: studentUserOf(0),
      streamId: STREAM,
      mark: '⚠️',
      state: 'studying',
      status: { kind: 'idle', days: 4 },
      lastActivity: { hours: 100 },
      module: { completed: 7, total: 20 },
      projects: { completed: 2, total: 5 },
      currentProject: { title: 'Функции', completed: 3, total: 8 },
      currentLesson: { title: 'Замыкания' },
      medianMinutes: 7,
    });
  });

  // Пауза (SC-12, К-11, К-5а): статус и паузы в потоке — из `progress.pause`,
  // начало счёта и пауза в простое — из карточки домена.
  test('на паузе: значок ⏸, статус «на паузе по», паузы в потоке', async () => {
    const world = worldOf([
      seed('paused', {
        hours: 100,
        pauseLastDay: '2026-05-27',
        pauses: { count: 2, days: 18 },
      }),
    ]);

    const student = dataOf(await open(world.kit())).student;

    expect(student).toMatchObject({
      mark: '⏸',
      status: { kind: 'paused', lastDay: '2026-05-27' },
      pauses: { count: 2, days: 18, termDays: 30 },
    });
  });

  test('без занятий не от последнего занятия и после паузы — начало счёта и последний день паузы', async () => {
    const from = Date.UTC(2026, 4, 13, 4);
    const world = worldOf([
      seed('critical', {
        hours: 288,
        idleFrom: from,
        pauseInIdleLastDay: '2026-05-27',
      }),
    ]);

    const student = dataOf(await open(world.kit())).student;

    expect(student?.status).toEqual({
      kind: 'longIdle',
      days: 12,
      from,
      pauseLastDay: '2026-05-27',
    });
  });

  test.each(['passed', 'left'] as const)(
    'положение %s с паузами в потоке — строка пауз есть, статуса нет (К-11)',
    async (standing) => {
      const world = worldOf([
        seed(standing, { pauses: { count: 1, days: 7 } }),
      ]);

      const student = dataOf(
        await open(world.kit(), { showLeft: true }),
      ).student;

      expect(student).not.toHaveProperty('status');
      expect(student?.pauses).toEqual({ count: 1, days: 7, termDays: 30 });
    },
  );

  test.each(['passed', 'not_mastered', 'unfinished', 'left'] as const)(
    'положение %s: «Сейчас» (проект и урок) не отдаётся, хотя расчёты их знают',
    async (standing) => {
      const world = worldOf([
        seed(standing, {
          detail: {
            project: { title: 'Проект 2: Функции', completed: 3, total: 8 },
            lesson: 'Урок 4: Замыкания',
          },
        }),
      ]);

      const student = dataOf(
        await open(world.kit(), { showLeft: true }),
      ).student;

      expect(student).not.toHaveProperty('currentProject');
      expect(student).not.toHaveProperty('currentLesson');
    },
  );

  test('ждёт итога: проект и урок отдаются — запись ещё учится', async () => {
    const world = worldOf([
      seed('awaiting_outcome', {
        detail: {
          project: { title: 'Проект 2: Функции', completed: 8, total: 8 },
          lesson: 'Урок 4: Замыкания',
        },
      }),
    ]);

    const student = dataOf(await open(world.kit())).student;

    expect(student?.currentProject).toBeDefined();
    expect(student?.currentLesson).toEqual({ title: 'Замыкания' });
  });

  test('зачисление, выпуск, время на шагах и число отзывов — из записи и прогресса студента', async () => {
    const world = worldOf([
      seed('passed', {
        enrolledAt: ENROLLED,
        graduatedAt: GRADUATED,
        studyMs: 19_800_000,
        reviews: 2,
      }),
    ]);

    const student = dataOf(await open(world.kit())).student;

    expect(student).toMatchObject({
      enrolledAt: ENROLLED,
      graduatedAt: GRADUATED,
      studyMs: 19_800_000,
      reviews: 2,
    });
  });

  test('нет данных — нет и поля: проекта, урока, темпа и последнего занятия', async () => {
    const world = worldOf([
      seed('on_track', { name: 'Алия', noActivity: true }),
    ]);

    const student = dataOf(await open(world.kit())).student;

    expect(student?.reviews).toBe(0);
    for (const absent of [
      'currentProject',
      'currentLesson',
      'medianMinutes',
      'lastActivity',
      'graduatedAt',
      'studyMs',
    ]) {
      expect(student).not.toHaveProperty(absent);
    }
  });

  test('профиля нет — человека в блоке и «Профиля» нет, имени-замены код не подставляет', async () => {
    const screen = await open(worldOf([seed('on_track')]).kit());

    expect(dataOf(screen).student).not.toHaveProperty('person');
    expect(dataOf(screen).student).not.toHaveProperty('name');
    expect(actionNames(screen)).not.toContain('profile');
  });

  test('выбывший: состояние «ушёл», статуса и последнего занятия нет даже при свежей активности, признаки исхода переданы — по ним вид назовёт причину ухода', async () => {
    const world = worldOf([
      seed('left', {
        hours: 30,
        detail: { signs: ['never_started', 'left_voluntarily'] },
      }),
    ]);

    const screen = await open(world.kit(), { showLeft: true });

    const student = dataOf(screen).student;
    expect(student?.state).toBe('left');
    expect(student?.signs).toEqual(['never_started', 'left_voluntarily']);
    expect(student).not.toHaveProperty('status');
    expect(student).not.toHaveProperty('lastActivity');
  });
});

describe('карточка студента, вход А — листание', () => {
  const three = () => worldOf(students(3));

  test('у первого скрыта «◀️ Пред.», «След. ▶️» есть; у последнего наоборот; у среднего обе', async () => {
    const first = await open(three().kit(), { studentId: record(0) });
    const middle = await open(three().kit(), { studentId: record(1) });
    const last = await open(three().kit(), { studentId: record(2) });

    expect(actionNames(first)).toContain('next');
    expect(actionNames(first)).not.toContain('prev');
    expect(actionNames(middle)).toEqual(
      expect.arrayContaining(['prev', 'next']),
    );
    expect(actionNames(last)).toContain('prev');
    expect(actionNames(last)).not.toContain('next');
  });

  test('«След. ▶️» и «◀️ Пред.» — карточка соседа по записи', async () => {
    const screen = await open(three().kit(), { studentId: record(1) });

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(
      movedTo('studentCard', { streamId: STREAM, studentId: record(2) }),
    );
    expect(prev).toEqual(
      movedTo('studentCard', { streamId: STREAM, studentId: record(0) }),
    );
  });

  test('листание не теряет фильтр: showLeft остаётся в адресе соседа', async () => {
    const world = worldOf([...students(2, 'on_track'), seed('left')]);
    const screen = await open(world.kit(), {
      studentId: record(1),
      showLeft: true,
    });

    const next = await act(screen, 'next');

    expect(next).toEqual(
      movedTo('studentCard', {
        streamId: STREAM,
        studentId: record(2),
        showLeft: true,
      }),
    );
  });

  test('выбывшие скрыты — листание их пропускает; показаны — идёт по ним на месте домена', async () => {
    const world = worldOf([seed('on_track'), seed('left'), seed('on_track')]);

    const hidden = await open(world.kit(), { studentId: record(0) });
    const shown = await open(world.kit(), {
      studentId: record(0),
      showLeft: true,
    });

    expect(dataOf(hidden).place).toEqual({
      position: { index: 0, total: 2 },
      nextId: record(2),
    });
    expect(dataOf(shown).place).toEqual({
      position: { index: 0, total: 3 },
      nextId: record(1),
    });
  });
});

describe('карточка студента, вход А — студент вне выборки', () => {
  test('студент скрыт фильтром, но назван в адресе — показан на своём месте порядка домена, прочие выбывшие скрыты', async () => {
    const world = worldOf([
      seed('on_track'),
      seed('on_track'),
      seed('left'),
      seed('left'),
    ]);

    const screen = await open(world.kit(), { studentId: record(2) });

    expect(shownId(screen)).toBe(record(2));
    expect(dataOf(screen).place).toEqual({
      position: { index: 2, total: 3 },
      prevId: record(1),
    });
  });

  test('записи нет в потоке — отказ «студент не найден», прогресс студента не читается', async () => {
    const kit = worldOf(students(3)).kit();

    const screen = await open(kit, { studentId: record(77) });

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STUDENT_NOT_FOUND' },
    });
    expect(callsOf(kit, 'getStudentProgress')).toHaveLength(0);
  });
});

describe('карточка студента, вход А — фильтр «выбывшие»', () => {
  const mixed = (): readonly StudentSeed[] => [
    seed('on_track'),
    seed('awaiting_outcome'),
    seed('passed'),
    seed('not_mastered'),
    seed('unfinished'),
    seed('left'),
  ];

  test('по умолчанию скрыты только выбывшие: окончившие и ждущие итога в листании всегда', async () => {
    const screen = await open(worldOf(mixed()).kit());

    expect(dataOf(screen).place?.position).toEqual({ index: 0, total: 5 });
  });

  test('выбывшие есть, скрыты — предлагается «показать»; «скрыть» нет', async () => {
    const screen = await open(worldOf(mixed()).kit());

    expect(actionNames(screen)).toContain('showLeft');
    expect(actionNames(screen)).not.toContain('hideLeft');
  });

  test('выбывшие показаны — предлагается «скрыть»; «показать» нет', async () => {
    const screen = await open(worldOf(mixed()).kit(), { showLeft: true });

    expect(actionNames(screen)).toContain('hideLeft');
    expect(actionNames(screen)).not.toContain('showLeft');
  });

  test.each([false, true])(
    'выбывших нет (showLeft: %s) — переключателей нет',
    async (showLeft) => {
      const screen = await open(worldOf(students(3)).kit(), { showLeft });

      expect(actionNames(screen)).not.toContain('showLeft');
      expect(actionNames(screen)).not.toContain('hideLeft');
    },
  );

  test('«Показать выбывших» — тот же студент остаётся на карточке, в адресе showLeft', async () => {
    const screen = await open(worldOf(mixed()).kit(), { studentId: record(2) });

    const outcome = await act(screen, 'showLeft');

    expect(outcome).toEqual(
      movedTo('studentCard', {
        streamId: STREAM,
        studentId: record(2),
        showLeft: true,
      }),
    );
  });

  test('«Показать выбывших» с первой карточки (студента в адресе нет) — остаётся первый студент', async () => {
    const screen = await open(worldOf(mixed()).kit());

    const outcome = await act(screen, 'showLeft');

    expect(outcome).toEqual(
      movedTo('studentCard', {
        streamId: STREAM,
        studentId: record(0),
        showLeft: true,
      }),
    );
  });

  test('«Скрыть выбывших» на невыбывшем — тот же студент, без showLeft', async () => {
    const screen = await open(worldOf(mixed()).kit(), {
      studentId: record(2),
      showLeft: true,
    });

    const outcome = await act(screen, 'hideLeft');

    expect(outcome).toEqual(
      movedTo('studentCard', { streamId: STREAM, studentId: record(2) }),
    );
  });

  test('«Скрыть выбывших» на выбывшем — канонический адрес: первый невыбывший, без showLeft', async () => {
    const screen = await open(worldOf(mixed()).kit(), {
      studentId: record(5),
      showLeft: true,
    });

    const outcome = await act(screen, 'hideLeft');

    expect(outcome).toEqual(movedTo('studentCard', { streamId: STREAM }));
  });
});

describe('карточка студента, вход А — кнопки', () => {
  const ALWAYS = ['progress', 'compare', 'toStream'];

  test.each([
    [false, 'on_track', false],
    [true, 'on_track', true],
    [true, 'left', false],
  ] as const)(
    'canManage %s, положение %s: «🎯 Итог» %s; прогресс, сравнение и «К потоку» — всегда',
    async (canManage, standing, withResult) => {
      const world = worldOf([seed(standing)], canManage);

      const screen = await open(world.kit(), {
        studentId: record(0),
        showLeft: true,
      });

      expect(actionNames(screen).includes('result')).toBe(withResult);
      expect(actionNames(screen)).toEqual(expect.arrayContaining(ALWAYS));
    },
  );
});

describe('карточка студента, вход А — переходы', () => {
  const world = () => worldOf(students(3), true);

  test('«📊 Прогресс» — прогресс текущего студента по записи', async () => {
    const screen = await open(world().kit(), { studentId: record(1) });

    const outcome = await act(screen, 'progress');

    expect(outcome).toEqual(movedTo('studyProgress', { studentId: record(1) }));
  });

  test('«🎯 Итог» — итог текущего студента этого потока; следующий по карточке назван в адресе, чтобы после итога идти к нему', async () => {
    const screen = await open(world().kit(), { studentId: record(1) });

    const outcome = await act(screen, 'result');

    expect(outcome).toEqual(
      movedTo('studentOutcome', {
        streamId: STREAM,
        studentId: record(1),
        nextStudentId: record(2),
      }),
    );
  });

  test('«🎯 Итог» у последнего студента — следующего в адресе нет', async () => {
    const screen = await open(world().kit(), { studentId: record(2) });

    const outcome = await act(screen, 'result');

    expect(outcome).toEqual(
      movedTo('studentOutcome', { streamId: STREAM, studentId: record(2) }),
    );
  });

  test('«📋 Сравнить всех» — сравнение потока; фильтр выбывших переходит вместе с ним', async () => {
    const plain = await open(world().kit());
    const shown = await open(world().kit(), { showLeft: true });

    const to = await act(plain, 'compare');
    const toShown = await act(shown, 'compare');

    expect(to).toEqual(movedTo('streamCompare', { streamId: STREAM }));
    expect(toShown).toEqual(
      movedTo('streamCompare', { streamId: STREAM, showLeft: true }),
    );
  });

  test('«⬅️ К потоку» — карточка этого потока', async () => {
    const screen = await open(world().kit());

    const outcome = await act(screen, 'toStream');

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });
});

describe('карточка студента, вход А — состояния', () => {
  test('студентов нет — блока и места нет, сводка с нулями; остаётся только «⬅️ К потоку»', async () => {
    const screen = await open(worldOf([]).kit());

    expect(dataOf(screen).student).toBeUndefined();
    expect(dataOf(screen).place).toBeUndefined();
    expect(dataOf(screen).summary?.total).toBe(0);
    expect(actionNames(screen)).toEqual(['toStream']);
  });

  test('все выбыли и скрыты — блока и места нет, сводка посчитала всех; есть «Показать выбывших» и «К потоку»', async () => {
    const screen = await open(worldOf(students(3, 'left'), true).kit());

    expect(dataOf(screen).student).toBeUndefined();
    expect(dataOf(screen).place).toBeUndefined();
    expect(dataOf(screen).summary).toMatchObject({ total: 3, left: 3 });
    expect([...actionNames(screen)].sort()).toEqual(['showLeft', 'toStream']);
  });

  test('отказ чтения имён не закрывает карточку: человека в блоке нет', async () => {
    const kit = worldOf([seed('on_track', { name: 'Алия' })]).kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).student).not.toHaveProperty('person');
    expect(dataOf(screen).student).not.toHaveProperty('name');
  });

  test('у записи нет расчётов по программе потока — отказ «поток не найден»', async () => {
    const world = worldOf(students(2)).withoutProgressCalc();

    const screen = await open(world.kit());

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STREAM_NOT_FOUND' },
    });
  });
});

describe('карточка студента, вход А — «Профиль»', () => {
  const named = () =>
    worldOf([
      seed('on_track', { name: 'Алия' }),
      seed('on_track', { name: 'Дана' }),
    ]);

  test('профиль показанного студента прочитан: «Профиль» доступен', async () => {
    const screen = await open(named().kit());

    expect(
      screen.view().actions.find((action) => action.name === 'profile')
        ?.availability,
    ).toEqual({ kind: 'available' });
  });

  test('«Профиль» ведёт на профиль показанного студента (uuid человека, а не записи студента)', async () => {
    const screen = await open(named().kit(), { studentId: record(1) });

    const outcome = await act(screen, 'profile');

    expect(outcome).toEqual(movedTo('profile', { userId: studentUserOf(1) }));
  });
});

describe('карточка студента, вход А — число чтений', () => {
  test('студентов 25: прогресс потока и прогресс студента — по одному чтению, состав не читается, имя — только текущего', async () => {
    const kit = worldOf(students(25)).kit();

    const screen = await open(kit, { studentId: record(12) });

    expect(shownId(screen)).toBe(record(12));
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(callsOf(kit, 'getStreamProgress')).toHaveLength(1);
    expect(callsOf(kit, 'getStreamMembers')).toHaveLength(0);
    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toEqual([{ studentId: record(12) }]);
    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [studentUserOf(12)] },
    ]);
    expect(callsOf(kit, 'listPersonAnswers').map((call) => call.input)).toEqual(
      [reviewsAsked(studentUserOf(12), STREAM)],
    );
  });

  test('вход А не читает то, что нужно входу Б: участия человека, потоки ментора, курсы и модули', async () => {
    const kit = worldOf(students(2)).kit();

    await open(kit, { studentId: record(1) });

    for (const uc of ['getUserStudy', 'listStreams', 'listCourses']) {
      expect(callsOf(kit, uc)).toEqual([]);
    }
  });
});

describe('карточка студента, вход А — режим и адрес', () => {
  test('адрес с потоком, без userId — вход А: режим «по потоку», сводка и статус потока есть, рамки человека и окон нет', async () => {
    const screen = await open(worldOf(students(2)).kit());

    const data = dataOf(screen);

    expect(data.entry).toBe('stream');
    expect(data.statusLabel).toBeDefined();
    expect(data.summary).toBeDefined();
    expect(data).not.toHaveProperty('frame');
    expect(data).not.toHaveProperty('otherAchievements');
    expect(actionNames(screen)).not.toContain('mentoring');
    expect(actionNames(screen)).not.toContain('authoring');
  });

  test('ни потока, ни человека в адресе — отказ «студент не найден», ничего не читается', async () => {
    const kit = worldOf(students(2)).kit();

    const screen = await openAt(kit, {});

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STUDENT_NOT_FOUND' },
    });
    expect(kit.ucs.calls).toEqual([]);
  });
});

describe('карточка студента, вход А — «📥 Отзывы»', () => {
  const reviewSeeds = (n: number) => [seed('on_track', { reviews: n })];

  test.each([
    [0, false],
    [1, true],
    [3, true],
  ] as const)(
    'отзывов %p: кнопка есть — %p, число в блоке',
    async (count, visible) => {
      const screen = await open(worldOf(reviewSeeds(count)).kit());

      expect(dataOf(screen).student?.reviews).toBe(count);
      expect(actionNames(screen).includes('reviews')).toBe(visible);
    },
  );

  test('«📥 Отзывы» — отзывы о показанном студенте за этот поток в роли студента; адрес — человек студента, а не запись', async () => {
    const screen = await open(worldOf(reviewSeeds(2)).kit());

    const outcome = await act(screen, 'reviews');

    expect(outcome).toEqual(
      movedTo('profileReviews', {
        userId: studentUserOf(0),
        streamId: STREAM,
        role: 'student',
        page: 0,
      }),
    );
  });

  test('профиль студента не прочитан — число отзывов и кнопка всё равно есть: адрес берётся из записи', async () => {
    const screen = await open(worldOf(reviewSeeds(1)).kit());

    expect(dataOf(screen).student).not.toHaveProperty('person');
    expect(actionNames(screen)).toContain('reviews');
  });

  test('число отзывов не получено: карточка открыта, в данных признак, кнопки нет, дефекта нет', async () => {
    const kit = worldOf(reviewSeeds(2)).kit();
    kit.ucs.answer(
      ListPersonAnswersUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).student).toMatchObject({
      reviews: 0,
      reviewsSilent: true,
    });
    expect(actionNames(screen)).not.toContain('reviews');
    expect(kit.faults).toEqual([]);
  });

  test('о нём сказали и как о менторе этого потока — в число идут только слова о студенте и соученике', async () => {
    const mentorId = studentUserOf(0);
    const polis = new ReviewWorldPolis().with({
      ...{ streamId: STREAM, subjectId: studentUserOf(1), mentorId },
      closedAt: ENROLLED,
      said: { [studentUserOf(1)]: { [mentorId]: 'Хороший ментор' } },
    });

    const screen = await open(worldOf(reviewSeeds(2)).withPolis(polis).kit());

    expect(dataOf(screen).student?.reviews).toBe(2);
  });

  test('студента на экране нет — отзывы не читаются', async () => {
    const kit = worldOf(students(2, 'left')).kit();

    await open(kit);

    expect(callsOf(kit, 'listPersonAnswers')).toEqual([]);
  });
});

describe('карточка студента, вход А — «↩️ Вернуть в поток»: доступность', () => {
  test.each([
    ['left', {}, true],
    ['on_track', {}, false],
    ['awaiting_outcome', {}, false],
    ['passed', {}, false],
    ['not_mastered', {}, false],
    ['unfinished', {}, false],
    ['on_track', { detail: { enrolled: true } }, false],
  ] as const)(
    'canReinstate true, положение %s %j: кнопка есть — %j',
    async (standing, extra, visible) => {
      const world = worldOf([seed(standing, extra)], true, true);

      const screen = await open(world.kit(), {
        studentId: record(0),
        showLeft: true,
      });

      expect(actionNames(screen).includes('reinstate')).toBe(visible);
    },
  );

  test('модератор, не ментор: выбывший, canReinstate false при управляющем и идущем потоке (status active, acceptsEntry) — кнопки нет: экран смотрит только canReinstate, «идёт» не выводит (D-72)', async () => {
    const kit = new StudentsWorld()
      .withStream(
        streamOf(1, {
          canManage: true,
          status: 'active',
          isEnrolling: false,
          acceptsEntry: true,
          canReinstate: false,
        }),
      )
      .withStudents(STREAM, [seed('left')])
      .kit();

    const screen = await open(kit, { studentId: record(0), showLeft: true });

    expect(actionNames(screen)).not.toContain('reinstate');
  });

  test('студента на экране нет (все выбыли и скрыты) — кнопки нет, даже при canReinstate', async () => {
    const world = worldOf(students(2, 'left'), true, true);

    const screen = await open(world.kit());

    expect(dataOf(screen).student).toBeUndefined();
    expect(actionNames(screen)).not.toContain('reinstate');
  });
});

describe('карточка студента, вход А — «↩️ Вернуть в поток»: действие', () => {
  const RETURN = 'reinstate';
  /** Три студента, выбывший — третий; поток идёт, зритель управляет. */
  const world = () =>
    worldOf([seed('on_track'), seed('on_track'), seed('left')], true, true);
  const confirmed = (screen: Opened) =>
    screen.act({ action: RETURN, confirmed: true, revision: 1, trace });

  test('сначала подтверждение, UC не вызван', async () => {
    const kit = world().kit();
    const screen = await open(kit, { studentId: record(2), showLeft: true });

    const asked = await act(screen, RETURN);

    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'reinstateStudent')).toEqual([]);
  });

  test('с подтверждением: reinstateStudent с потоком из адреса и записью показанного студента', async () => {
    const kit = world().kit();
    const screen = await open(kit, { studentId: record(2), showLeft: true });

    await confirmed(screen);

    expect(callsOf(kit, 'reinstateStudent').map((call) => call.input)).toEqual([
      { streamId: STREAM, studentId: record(2) },
    ]);
  });

  test('адрес без студента: показан единственный выбывший — его запись уходит в команду', async () => {
    const kit = worldOf([seed('left')], true, true).kit();
    const screen = await open(kit, { showLeft: true });

    await confirmed(screen);

    expect(callsOf(kit, 'reinstateStudent').map((call) => call.input)).toEqual([
      { streamId: STREAM, studentId: record(0) },
    ]);
  });

  test('после выполнения — тот же адрес (студент и showLeft из адреса): экран остаётся и перечитывается', async () => {
    const kit = world().kit();
    const screen = await open(kit, { studentId: record(2), showLeft: true });

    const outcome = await confirmed(screen);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'getStreamProgress')).toHaveLength(2);
  });

  test('без showLeft в адресе (студент назван адресом) — тот же адрес: экран остаётся и перечитывается', async () => {
    const kit = world().kit();
    const screen = await open(kit, { studentId: record(2) });

    const outcome = await confirmed(screen);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'getStreamProgress')).toHaveLength(2);
  });

  test('адрес без студента (showLeft, единственный выбывший) — переход на карточку этого студента с showLeft', async () => {
    const screen = await open(worldOf([seed('left')], true, true).kit(), {
      showLeft: true,
    });

    const outcome = await confirmed(screen);

    expect(outcome).toEqual(
      movedTo('studentCard', {
        streamId: STREAM,
        studentId: record(0),
        showLeft: true,
      }),
    );
  });

  test('NOT_ABANDONED (уже вернули или не выбывал) перехвачен: экран остаётся и перечитывается, а не отказ', async () => {
    const kit = world()
      .withReinstateRefusal(StudentErrors.NOT_ABANDONED.make())
      .kit();
    const screen = await open(kit, { studentId: record(2), showLeft: true });

    const outcome = await confirmed(screen);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'getStreamProgress')).toHaveLength(2);
  });

  test('отказ RETURN_CLOSED не перехвачен: refused с кодом (не текстом), экран не перечитан', async () => {
    const error = StudentErrors.RETURN_CLOSED.make();
    const kit = world().withReinstateRefusal(error).kit();
    const screen = await open(kit, { studentId: record(2), showLeft: true });

    const outcome = await confirmed(screen);

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: error.code, caught: false },
    });
    expect(callsOf(kit, 'getStreamProgress')).toHaveLength(1);
  });
});

// ── Вход Б «по человеку»: адрес с `userId` ──────────────────────────────────
// Листаем участия человека в порядке `getUserStudy` (экран его не сортирует и
// не пересчитывает), ключ листания — запись студента (`studentId`): у человека
// одна запись на поток. Рамка — итоги `getUserStudy.summary` на каждой карточке.
// Показанный поток читается `getStream` (название, `canManage`, `canReinstate`):
// отказ декоративен — название пропадает, кнопки управления скрыты. Прогресс —
// `getStudentProgress` показанной записи, как во входе А; имя человека не
// читается (его профиль — экран, откуда пришли). Кнопки окон «🧭 Менторство» и
// «✍️ Авторство» — по достижениям человека (`otherAchievements`, как в окнах
// профиля). Кнопок входа А (профиль, сравнение, фильтр выбывших, «К потоку») нет;
// фильтр `showLeft` вход Б не знает.

/** Человек входа Б и номера его записей в потоках 1, 2 и 3 мира. */
const PERSON = studentUserOf(7);
const FIRST = 0;
const SECOND = 10;
const THIRD = 20;

const SUMMARY = {
  since: ENROLLED,
  lastStudyAt: GRADUATED,
  studyDays: 41,
  rhythm: { periodWeeks: 36, activeWeeks: 24, longestStreak: 9 },
};

type PersonWorldOptions = {
  readonly first?: Partial<StudentSeed>;
  readonly second?: Partial<StudentSeed>;
  readonly third?: Partial<StudentSeed>;
  /** Номера записей в порядке `getUserStudy`; нет — первая, вторая, третья. */
  readonly order?: readonly number[];
};

/**
 * Человек с записью в каждом из трёх потоков: в первом учится (управлять нечем),
 * во втором прошёл модуль (зритель управляет потоком), в третьем выбыл
 * (зритель управляет идущим потоком и может вернуть). В потоке 1 есть посторонний
 * студент: вход Б его не читает.
 */
const personWorld = (options: PersonWorldOptions = {}) =>
  new StudentsWorld()
    .withStream(streamOf(1))
    .withStream(streamOf(2, { canManage: true, status: 'completed' }))
    .withStream(
      streamOf(3, { canManage: true, canReinstate: true, status: 'active' }),
    )
    .withStudents(
      streamId(1),
      [seed('on_track', { user: 7, ...options.first }), seed('on_track')],
      FIRST,
    )
    .withStudents(
      streamId(2),
      [seed('passed', { user: 7, ...options.second })],
      SECOND,
    )
    .withStudents(
      streamId(3),
      [seed('left', { user: 7, ...options.third })],
      THIRD,
    )
    .withUserStudy(options.order ?? [FIRST, SECOND, THIRD], SUMMARY);

const openPerson = (kit: RuntimeKit, params: Params = {}) =>
  openAt(kit, { userId: PERSON, ...params });

describe('карточка студента, вход Б — режим, порядок и соседи', () => {
  test('без студента в адресе показана первая запись порядка getUserStudy; режим «по человеку»', async () => {
    const screen = await openPerson(personWorld().kit());

    expect(dataOf(screen).entry).toBe('person');
    expect(shownId(screen)).toBe(record(FIRST));
    expect(dataOf(screen).place).toEqual({
      position: { index: 0, total: 3 },
      nextId: record(SECOND),
    });
  });

  test('порядок — как у getUserStudy: экран не сортирует', async () => {
    const world = personWorld({ order: [THIRD, FIRST, SECOND] });

    const screen = await openPerson(world.kit());

    expect(shownId(screen)).toBe(record(THIRD));
    expect(dataOf(screen).place).toEqual({
      position: { index: 0, total: 3 },
      nextId: record(FIRST),
    });
  });

  test('студент из адреса — запись человека: соседи по записи, место в порядке', async () => {
    const screen = await openPerson(personWorld().kit(), {
      studentId: record(SECOND),
    });

    expect(shownId(screen)).toBe(record(SECOND));
    expect(dataOf(screen).place).toEqual({
      position: { index: 1, total: 3 },
      prevId: record(FIRST),
      nextId: record(THIRD),
    });
  });

  test('выбывшая запись листается без фильтра: showLeft в адресе входа Б ничего не меняет, переключателей нет', async () => {
    const plain = await openPerson(personWorld().kit());
    const flagged = await openPerson(personWorld().kit(), { showLeft: true });

    expect(dataOf(flagged).place).toEqual(dataOf(plain).place);
    for (const screen of [plain, flagged]) {
      expect(actionNames(screen)).not.toContain('showLeft');
      expect(actionNames(screen)).not.toContain('hideLeft');
    }
  });

  test('запись не принадлежит человеку (студент другого человека в том же потоке) — отказ «студент не найден», прогресс не читается', async () => {
    const kit = personWorld().kit();

    const screen = await openPerson(kit, { studentId: record(1) });

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STUDENT_NOT_FOUND' },
    });
    expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
  });

  test('участий нет — блока, места и рамки нет, поток и прогресс не читаются, кнопок записи нет', async () => {
    const kit = new StudentsWorld().withStream(streamOf(1)).kit();

    const screen = await openPerson(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).student).toBeUndefined();
    expect(dataOf(screen).place).toBeUndefined();
    expect(dataOf(screen)).not.toHaveProperty('frame');
    expect(callsOf(kit, 'getStream')).toEqual([]);
    expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
    for (const name of [
      'prev',
      'next',
      'progress',
      'stream',
      'result',
      'reinstate',
      'reviews',
    ]) {
      expect(actionNames(screen)).not.toContain(name);
    }
  });

  test('отказ getUserStudy — отказ экрана: порядок не из чего взять', async () => {
    const kit = personWorld().kit();
    kit.ucs.answer(
      GetUserStudyUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await openPerson(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVER_INTERNAL' },
    });
  });

  test('у записи нет расчётов по программе потока — отказ «поток не найден»', async () => {
    const world = personWorld().withoutProgressCalc();

    const screen = await openPerson(world.kit());

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STREAM_NOT_FOUND' },
    });
  });
});

describe('карточка студента, вход Б — чтения', () => {
  test('показанная запись: getUserStudy по человеку, getStream её потока, getStudentProgress, отзывы о человеке за поток в роли студента; студентов потока и имён не читает', async () => {
    const kit = personWorld().kit();

    await openPerson(kit, { studentId: record(SECOND) });

    const inputs = (uc: string) => callsOf(kit, uc).map((call) => call.input);
    expect(inputs('getUserStudy')).toEqual([{ userId: PERSON }]);
    expect(inputs('getStream')).toEqual([{ streamId: streamId(2) }]);
    expect(inputs('getStudentProgress')).toEqual([
      { studentId: record(SECOND) },
    ]);
    expect(inputs('listPersonAnswers')).toEqual([
      reviewsAsked(PERSON, streamId(2)),
    ]);
    expect(callsOf(kit, 'getStreamProgress')).toEqual([]);
    expect(callsOf(kit, 'getStreamMembers')).toEqual([]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
  });
});

describe('карточка студента, вход Б — шапка, рамка и блок', () => {
  test('рамка — итоги getUserStudy как есть, на каждой карточке, не только на первой', async () => {
    for (const no of [FIRST, SECOND, THIRD]) {
      const screen = await openPerson(personWorld().kit(), {
        studentId: record(no),
      });

      expect(dataOf(screen).frame).toEqual(SUMMARY);
    }
  });

  test('поля итогов без данных рамки не отдаются; итогов нет — нет и рамки', async () => {
    const lean = await openPerson(
      personWorld().withUserStudy([FIRST], { since: ENROLLED }).kit(),
    );
    const none = await openPerson(personWorld().withUserStudy([FIRST]).kit());

    expect(dataOf(lean).frame).toStrictEqual({ since: ENROLLED });
    expect(dataOf(none)).not.toHaveProperty('frame');
  });

  test('шапка — название показанного потока (getStream); статуса и разбивки потока во входе Б нет', async () => {
    const screen = await openPerson(personWorld().kit(), {
      studentId: record(SECOND),
    });

    expect(dataOf(screen).streamTitle).toBe('Поток 2');
    expect(dataOf(screen)).not.toHaveProperty('statusLabel');
    expect(dataOf(screen)).not.toHaveProperty('summary');
  });

  test('блок записи: запись, поток и человек для адресов, зачисление, выпуск, время на шагах, темп из карточки; имени человека нет', async () => {
    const world = personWorld({
      second: {
        enrolledAt: ENROLLED,
        graduatedAt: GRADUATED,
        studyMs: 19_800_000,
        median: 7,
        reviews: 2,
      },
    });

    const screen = await openPerson(world.kit(), {
      studentId: record(SECOND),
    });

    expect(dataOf(screen).student).toMatchObject({
      studentId: record(SECOND),
      streamId: streamId(2),
      userId: PERSON,
      mark: '✅',
      enrolledAt: ENROLLED,
      graduatedAt: GRADUATED,
      studyMs: 19_800_000,
      medianMinutes: 7,
      reviews: 2,
    });
    expect(dataOf(screen).student).not.toHaveProperty('person');
  });
});

describe('карточка студента, вход Б — права из потока показанной записи', () => {
  test('canManage и canReinstate — из getStream потока той записи, что на экране: «Итог» есть у прошедшего в управляемом потоке, нет в чужом; «Вернуть» — у выбывшего в идущем', async () => {
    const world = () => personWorld();

    const first = await openPerson(world().kit(), { studentId: record(FIRST) });
    const second = await openPerson(world().kit(), {
      studentId: record(SECOND),
    });
    const third = await openPerson(world().kit(), { studentId: record(THIRD) });

    expect(dataOf(first)).toMatchObject({
      canManage: false,
      canReinstate: false,
    });
    expect(dataOf(second)).toMatchObject({
      canManage: true,
      canReinstate: false,
    });
    expect(dataOf(third)).toMatchObject({
      canManage: true,
      canReinstate: true,
    });
    expect(actionNames(first)).not.toContain('result');
    expect(actionNames(second)).toContain('result');
    expect(actionNames(second)).not.toContain('reinstate');
    expect(actionNames(third)).toContain('reinstate');
    expect(actionNames(third)).not.toContain('result');
  });

  test('отказ getStream декоративен: карточка открыта, названия нет, «Итог» и «Вернуть» скрыты, прогресс и история остались, дефекта нет', async () => {
    const kit = personWorld().kit();
    kit.ucs.answer(GetStreamUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await openPerson(kit, { studentId: record(THIRD) });

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).not.toHaveProperty('streamTitle');
    expect(dataOf(screen)).toMatchObject({
      canManage: false,
      canReinstate: false,
    });
    expect(actionNames(screen)).not.toContain('result');
    expect(actionNames(screen)).not.toContain('reinstate');
    expect(actionNames(screen)).toContain('stream');
    expect(kit.faults).toEqual([]);
  });
});

describe('карточка студента, вход Б — сервис молчит', () => {
  test.each([
    ['поток записи', GetStreamUcDef],
    ['окно «Менторство»', ListStreamsUcDef],
  ])('%s — отказ, а не карточка без прав и окон', async (_, read) => {
    const kit = personWorld().withAchievements({ mentored: 1 }).kit();
    kit.ucs.answer(
      read,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await openPerson(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });
});

describe('карточка студента, вход Б — кнопки и переходы', () => {
  test('у первой карточки скрыта «◀️ Пред.», у последней — «След. ▶️», у средней обе', async () => {
    const at = (no: number) =>
      openPerson(personWorld().kit(), { studentId: record(no) });

    const first = await at(FIRST);
    const middle = await at(SECOND);
    const last = await at(THIRD);

    expect(actionNames(first)).toContain('next');
    expect(actionNames(first)).not.toContain('prev');
    expect(actionNames(middle)).toEqual(
      expect.arrayContaining(['prev', 'next']),
    );
    expect(actionNames(last)).toContain('prev');
    expect(actionNames(last)).not.toContain('next');
  });

  test('«След. ▶️» и «◀️ Пред.» — карточка соседней записи того же человека; потока и фильтра в адресе нет', async () => {
    const screen = await openPerson(personWorld().kit(), {
      studentId: record(SECOND),
    });

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(
      movedTo('studentCard', { userId: PERSON, studentId: record(THIRD) }),
    );
    expect(prev).toEqual(
      movedTo('studentCard', { userId: PERSON, studentId: record(FIRST) }),
    );
  });

  test('кнопок входа А нет: «Профиль», «Сравнить всех», «К потоку» — даже на выбывшей записи', async () => {
    const screen = await openPerson(personWorld().kit(), {
      studentId: record(THIRD),
    });

    for (const name of ['profile', 'compare', 'toStream']) {
      expect(actionNames(screen)).not.toContain(name);
    }
  });

  test('«📊 Прогресс» на входе Б скрыт; «🔎 Поток» — карточка потока показанной записи, а не адреса', async () => {
    const screen = await openPerson(personWorld().kit(), {
      studentId: record(SECOND),
    });

    expect(actionNames(screen)).not.toContain('progress');
    expect(await act(screen, 'stream')).toEqual(
      movedTo('streamCard', { streamId: streamId(2) }),
    );
  });

  test('«🎯 Итог» — итог показанной записи её потока с человеком входа: возврат — в карточку человека; следующего студента в адресе нет: листание входа Б — потоки человека, а не студенты', async () => {
    const screen = await openPerson(personWorld().kit(), {
      studentId: record(SECOND),
    });

    const outcome = await act(screen, 'result');

    expect(outcome).toEqual(
      movedTo('studentOutcome', {
        streamId: streamId(2),
        studentId: record(SECOND),
        userId: PERSON,
      }),
    );
  });
});

describe('карточка студента, вход Б — «📥 Отзывы»', () => {
  test.each([
    [0, false],
    [2, true],
  ] as const)(
    'отзывов %p за показанный поток: кнопка есть — %p',
    async (reviews, visible) => {
      const screen = await openPerson(
        personWorld({ second: { reviews } }).kit(),
        { studentId: record(SECOND) },
      );

      expect(dataOf(screen).student?.reviews).toBe(reviews);
      expect(actionNames(screen).includes('reviews')).toBe(visible);
    },
  );

  test('отзывы считаются по показанному потоку: у соседней записи их нет — кнопки нет', async () => {
    const world = () => personWorld({ second: { reviews: 2 } });

    const other = await openPerson(world().kit(), { studentId: record(FIRST) });

    expect(actionNames(other)).not.toContain('reviews');
  });

  test('поток записи не прочитан (прав нет): polis потока неизвестен — число не получено, а не ноль; отзывы не читаются', async () => {
    const kit = personWorld({ second: { reviews: 2 } }).kit();
    kit.ucs.answer(
      GetStreamUcDef,
      refuse(StreamErrors.NOT_FOUND.make({ streamId: streamId(2) })),
    );

    const screen = await openPerson(kit, { studentId: record(SECOND) });

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).student).toMatchObject({
      reviews: 0,
      reviewsSilent: true,
    });
    expect(callsOf(kit, 'listPersonAnswers')).toEqual([]);
  });

  test('«📥 Отзывы» — отзывы о человеке за поток показанной записи в роли студента', async () => {
    const screen = await openPerson(
      personWorld({ second: { reviews: 2 } }).kit(),
      { studentId: record(SECOND) },
    );

    const outcome = await act(screen, 'reviews');

    expect(outcome).toEqual(
      movedTo('profileReviews', {
        userId: PERSON,
        streamId: streamId(2),
        role: 'student',
        page: 0,
      }),
    );
  });

  test('число отзывов не получено: карточка открыта, в данных признак, кнопки нет, дефекта нет', async () => {
    const kit = personWorld({ second: { reviews: 2 } }).kit();
    kit.ucs.answer(
      ListPersonAnswersUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await openPerson(kit, { studentId: record(SECOND) });

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).student).toMatchObject({
      reviews: 0,
      reviewsSilent: true,
    });
    expect(actionNames(screen)).not.toContain('reviews');
    expect(kit.faults).toEqual([]);
  });
});

describe('карточка студента, вход Б — окна «🧭 Менторство» и «✍️ Авторство»', () => {
  const kindsOf = (screen: Opened) =>
    [...(dataOf(screen).otherAchievements ?? [])].sort();

  test('человек ведёт потоки и пишет курсы — оба окна, достижение «студент» (своё) в списке не названо', async () => {
    const world = personWorld().withAchievements({ mentored: 2, courses: 1 });

    const screen = await openPerson(world.kit());

    expect(kindsOf(screen)).toEqual(['author', 'mentor']);
    expect(actionNames(screen)).toEqual(
      expect.arrayContaining(['mentoring', 'authoring']),
    );
  });

  test('достижений кроме учёбы нет — поля и кнопок окон нет', async () => {
    const screen = await openPerson(personWorld().kit());

    expect(dataOf(screen)).not.toHaveProperty('otherAchievements');
    expect(actionNames(screen)).not.toContain('mentoring');
    expect(actionNames(screen)).not.toContain('authoring');
  });

  test.each([
    [{ mentored: 1 }, ['mentoring']],
    [{ courses: 1 }, ['authoring']],
  ] as const)('достижения %j — кнопки окон %j', async (counts, windows) => {
    const screen = await openPerson(
      personWorld().withAchievements(counts).kit(),
    );

    expect(
      actionNames(screen).filter(
        (name) => name === 'mentoring' || name === 'authoring',
      ),
    ).toEqual([...windows]);
  });

  test('окна — первая карточка окна с userId человека', async () => {
    const screen = await openPerson(
      personWorld().withAchievements({ mentored: 1, courses: 1 }).kit(),
      { studentId: record(SECOND) },
    );

    expect(await act(screen, 'mentoring')).toEqual(
      movedTo('profileMentoring', { userId: PERSON, page: 0 }),
    );
    expect(await act(screen, 'authoring')).toEqual(
      movedTo('profileAuthoring', { userId: PERSON, page: 0 }),
    );
  });

  test('чтения достижений: потоки ментора и курсы автора по человеку; участия читаются один раз — их знает основное чтение', async () => {
    const kit = personWorld().withAchievements({ mentored: 1 }).kit();

    await openPerson(kit);

    const inputs = (uc: string) => callsOf(kit, uc).map((call) => call.input);
    expect(inputs('listStreams')).toEqual([{ mentorId: PERSON }]);
    expect(inputs('listCourses')).toEqual([{ authorId: PERSON }]);
    expect(callsOf(kit, 'getUserStudy')).toHaveLength(1);
  });

  test('отказ чтения достижений декоративен: карточка открыта, окон нет, дефекта нет', async () => {
    const kit = personWorld().withAchievements({ mentored: 1 }).kit();
    kit.ucs.answer(ListStreamsUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await openPerson(kit);

    expect(screen.view().status).toBe('ready');
    expect(actionNames(screen)).not.toContain('mentoring');
    expect(kit.faults).toEqual([]);
  });
});

describe('карточка студента, вход Б — «↩️ Вернуть в поток»', () => {
  /** Выбывшая запись первая в порядке: адрес без студента показывает её. */
  const world = () => personWorld({ order: [THIRD, FIRST, SECOND] });
  const confirmed = (screen: Opened) =>
    screen.act({ action: 'reinstate', confirmed: true, revision: 1, trace });

  test('с подтверждением: поток команды — поток показанной записи, а не адреса (в адресе потока нет)', async () => {
    const kit = world().kit();
    const screen = await openPerson(kit, { studentId: record(THIRD) });

    await confirmed(screen);

    expect(callsOf(kit, 'reinstateStudent').map((call) => call.input)).toEqual([
      { streamId: streamId(3), studentId: record(THIRD) },
    ]);
  });

  test('после выполнения с записью в адресе — экран остаётся и перечитывается', async () => {
    const kit = world().kit();
    const screen = await openPerson(kit, { studentId: record(THIRD) });

    const outcome = await confirmed(screen);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'getUserStudy')).toHaveLength(2);
  });

  test('адрес без записи (показана первая) — переход на карточку этой записи того же человека', async () => {
    const screen = await openPerson(world().kit());

    const outcome = await confirmed(screen);

    expect(outcome).toEqual(
      movedTo('studentCard', { userId: PERSON, studentId: record(THIRD) }),
    );
  });
});
