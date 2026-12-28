import { describe, expect, test } from 'bun:test';
import {
  GetStudentProgressUcDef,
  type StepHistoryEntry,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { type NamedPersonVo, StudentHistoryScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  GUEST,
  historyStepId,
  issuedAtOf,
  MentoringWorld,
  refuse,
  STUDENT_NAME,
  STUDENT_RECORD,
  STUDENT_USER,
  streamId,
  streamOf,
  subjectContext,
} from '../mentoring-world.test-kit';

// Код экрана «История шагов»: публичная, как прогресс студента — читает любой,
// кнопок управления нет (`canManage` не нужен). Шаги — как отдал домен (по
// возрастанию выдачи), экран показывает свежие сверху и листает по 10;
// порядок и числа домена он не пересчитывает (DOM-18). Подпись места —
// «Проект · Урок — шаг k/M» из позиции шага с очищенными названиями; дата и
// время на шаг — сырые числа, их оформляет представление по зоне места.
// Зачтённый синхронизацией шаг — без времени; шаг, которого нет в программе, —
// без места; не пройденный — без даты завершения. Запись другого потока
// домен отвергает `NOT_FOUND`, экран отказ не прячет.
//
// Режимы: по 10 шагов (по умолчанию, без `view` в адресе), по дням выдачи и
// сводкой по неделям. Дни и недели — по зоне места беседы (в тестах
// `Asia/Oral`, UTC+5: `issuedAtOf(1…10)` — 01.12.2026, `11…34` — 02.12,
// `131` — 07.12, понедельник). День больше 10 шагов делится на части; в
// сводке недели выдача считается по дню выдачи, прохождение и время — по дню
// прохождения. Выбранный режим скрыт, смена режима сбрасывает страницу; при
// пустой истории режимов нет.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const PAGE_SIZE = 10;
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

type Row = {
  place?: string;
  issuedAt: number;
  completedAt?: number;
  studyMs?: number;
  credited: boolean;
};

type Data = {
  streamTitle: string;
  person?: NamedPersonVo;
  steps: Row[];
  view: 'steps' | 'day' | 'week';
  day?: { date: string; part: number; parts: number };
  week?: {
    from: string;
    to: string;
    days: {
      date: string;
      issued: number;
      completed: number;
      credited: number;
      studyMs: number;
    }[];
  };
  page: number;
  pages: number;
};

/** Шаг истории `n`: пройден через час после выдачи, время в занятиях — 20 минут. */
const entry = (
  n: number,
  extra: Partial<StepHistoryEntry> = {},
): StepHistoryEntry => ({
  stepId: historyStepId(n),
  issuedAt: issuedAtOf(n),
  completedAt: issuedAtOf(n) + HOUR,
  studyMs: 20 * MINUTE,
  credited: false,
  position: {
    projectIndex: 1,
    projectTitle: '🚀 Проект: Основы JavaScript',
    lessonIndex: 1,
    lessonTitle: 'Урок: Переменные',
    stepIndex: n,
    totalSteps: 30,
  },
  ...extra,
});

/** `count` пройденных шагов подряд, по возрастанию выдачи. */
const history = (count: number): readonly StepHistoryEntry[] =>
  Array.from({ length: count }, (_, i) => entry(i + 1));

const worldOf = (entries: readonly StepHistoryEntry[]) =>
  new MentoringWorld()
    .withStream(streamOf(1, { title: 'Fullstack JavaScript — осень' }))
    .withStudent({ status: 'active' })
    .withPerson(STUDENT_USER, STUDENT_NAME)
    .withHistory(entries);

const open = (kit: RuntimeKit, page?: number, subject: string = GUEST) =>
  kit.runtime.open(
    StudentHistoryScreenDef.at({
      streamId: STREAM,
      studentId: STUDENT_RECORD,
      ...(page === undefined ? {} : { page }),
    }),
    RuntimeKit.options(subjectContext(subject)),
  );

/** Экран в режиме `view` на странице `page`. */
const openIn = (kit: RuntimeKit, view: 'day' | 'week', page?: number) =>
  kit.runtime.open(
    StudentHistoryScreenDef.at({
      streamId: STREAM,
      studentId: STUDENT_RECORD,
      view,
      ...(page === undefined ? {} : { page }),
    }),
    RuntimeKit.options(subjectContext(GUEST)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

/** Студент так, как его собирает код: поля показа записи профиля. */
const STUDENT_PERSON = { uuid: STUDENT_USER, name: STUDENT_NAME };

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const act = (screen: Opened, action: string) =>
  screen.act({ action, revision: 1, trace });

/** Времена выдачи показанных шагов, сверху вниз. */
const issuedOf = (screen: Opened) =>
  dataOf(screen).steps.map((row) => row.issuedAt);

/** Времена выдачи шагов `from…to` в порядке показа: свежие сверху. */
const newestFirst = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => issuedAtOf(to - i));

describe('история шагов — чтения', () => {
  test('история читается одним вызовом с потоком и записью; название потока — из getStream, имя — из профиля студента', async () => {
    const kit = worldOf(history(3)).kit();

    const screen = await open(kit);

    expect(dataOf(screen)).toMatchObject({
      streamTitle: 'Fullstack JavaScript — осень',
      person: STUDENT_PERSON,
    });
    expect(callsOf(kit, 'getStudentHistory').map((call) => call.input)).toEqual(
      [{ streamId: STREAM, studentId: STUDENT_RECORD }],
    );
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
  });

  test('профиля студента нет — человека в данных и «Профиля» нет, экран открыт', async () => {
    const world = new MentoringWorld()
      .withStream(streamOf(1))
      .withStudent({ status: 'active' })
      .withHistory(history(2));

    const screen = await open(world.kit());

    expect(screen.view().status).toBe('ready');
    expect('person' in dataOf(screen)).toBe(false);
    expect(actionNames(screen)).not.toContain('profile');
  });

  test('отказ getUsersByIds — человека нет, история показана', async () => {
    const kit = worldOf(history(2)).kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect('person' in dataOf(screen)).toBe(false);
    expect(dataOf(screen).steps).toHaveLength(2);
  });

  test('polis молчит о записи студента — отказ, а не история без человека', async () => {
    const kit = worldOf(history(2)).kit();
    kit.ucs.answer(
      GetStudentProgressUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect((await open(kit)).view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  test('прочий отказ записи студента — история без человека', async () => {
    const kit = worldOf(history(2)).kit();
    kit.ucs.answer(
      GetStudentProgressUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(dataOf(screen).steps).toHaveLength(2);
    expect('person' in dataOf(screen)).toBe(false);
  });
});

describe('история шагов — порядок и строки', () => {
  test('свежие сверху: домен отдаёт по возрастанию выдачи, экран показывает обратный порядок', async () => {
    const screen = await open(worldOf(history(4)).kit());

    expect(issuedOf(screen)).toEqual(newestFirst(1, 4));
  });

  test('пройденный шаг: место «Проект · Урок — шаг k/M» с очищенными названиями, выдан, пройден, время на шаг', async () => {
    const screen = await open(worldOf([entry(2)]).kit());

    expect(dataOf(screen).steps).toHaveLength(1);
    expect(dataOf(screen).steps[0]).toMatchObject({
      place: 'Основы JavaScript · Переменные — шаг 2/30',
      issuedAt: issuedAtOf(2),
      completedAt: issuedAtOf(2) + HOUR,
      studyMs: 20 * MINUTE,
      credited: false,
    });
  });

  test('зачтён синхронизацией: признак есть, времени на шаг нет', async () => {
    const screen = await open(
      worldOf([entry(1, { credited: true, studyMs: undefined })]).kit(),
    );

    const [row] = dataOf(screen).steps;
    expect(row?.credited).toBe(true);
    expect('studyMs' in (row as Row)).toBe(false);
    expect(row?.completedAt).toBe(issuedAtOf(1) + HOUR);
  });

  test('не пройден: выдан есть, даты завершения и времени нет', async () => {
    const screen = await open(
      worldOf([entry(1, { completedAt: undefined, studyMs: undefined })]).kit(),
    );

    const [row] = dataOf(screen).steps;
    expect(row?.issuedAt).toBe(issuedAtOf(1));
    expect('completedAt' in (row as Row)).toBe(false);
    expect('studyMs' in (row as Row)).toBe(false);
    expect(row?.credited).toBe(false);
  });

  test('шага нет в программе (позиции нет): места в строке нет, остальное — как есть', async () => {
    const screen = await open(
      worldOf([entry(1, { position: undefined })]).kit(),
    );

    const [row] = dataOf(screen).steps;
    expect('place' in (row as Row)).toBe(false);
    expect(row?.issuedAt).toBe(issuedAtOf(1));
    expect(row?.studyMs).toBe(20 * MINUTE);
  });
});

describe('история шагов — страницы', () => {
  const world = () => worldOf(history(25));

  test('по 10 шагов: первая страница — 25…16, страниц три', async () => {
    const screen = await open(world().kit());

    expect(issuedOf(screen)).toEqual(newestFirst(16, 25));
    expect(dataOf(screen)).toMatchObject({ page: 0, pages: 3 });
    expect(dataOf(screen).steps).toHaveLength(PAGE_SIZE);
  });

  test('«◀️ Пред.» скрыта на первой странице, «След. ▶️» — на последней (края — `PageWindow`, здесь проводка)', async () => {
    const first = await open(world().kit());
    const last = await open(world().kit(), 2);

    expect(actionNames(first)).toContain('next');
    expect(actionNames(first)).not.toContain('prev');
    expect(actionNames(last)).toContain('prev');
    expect(actionNames(last)).not.toContain('next');
  });

  test('«След. ▶️» и «◀️ Пред.» — адрес соседней страницы; первая страница — без номера', async () => {
    const screen = await open(world().kit(), 1);

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(
      movedTo('studentHistory', {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
        page: 2,
      }),
    );
    expect(prev).toEqual(
      movedTo('studentHistory', {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
      }),
    );
  });

  test('листание — от фактической страницы: адрес за концом, «◀️ Пред.» ведёт на предпоследнюю', async () => {
    const screen = await open(world().kit(), 9);

    const outcome = await act(screen, 'prev');

    expect(outcome).toEqual(
      movedTo('studentHistory', {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
        page: 1,
      }),
    );
  });
});

describe('история шагов — «Профиль»', () => {
  const profileOfScreen = (screen: Opened) =>
    screen.view().actions.find((action) => action.name === 'profile');

  test('профиль студента прочитан: «Профиль» доступен', async () => {
    const screen = await open(worldOf(history(2)).kit());

    expect(profileOfScreen(screen)?.availability).toEqual({
      kind: 'available',
    });
  });

  test('«Профиль» ведёт на профиль студента (uuid человека, а не записи студента)', async () => {
    const screen = await open(worldOf(history(2)).kit());

    const outcome = await act(screen, 'profile');

    expect(outcome).toEqual(movedTo('profile', { userId: STUDENT_USER }));
  });
});

describe('история шагов — пусто и возврат', () => {
  test('шагов нет: список пуст, страница одна, листания и режимов нет, «К студенту» остаётся', async () => {
    const screen = await open(worldOf([]).kit());

    expect(dataOf(screen).steps).toEqual([]);
    expect(dataOf(screen)).toMatchObject({ page: 0, pages: 1 });
    expect(actionNames(screen)).toEqual(['profile', 'toStudent']);
  });

  test.each(['day', 'week'] as const)(
    'шагов нет в режиме %s: ни дня, ни недели, страница одна, режимов нет',
    async (view) => {
      const screen = await openIn(worldOf([]).kit(), view);

      expect(dataOf(screen)).toEqual({
        streamTitle: 'Fullstack JavaScript — осень',
        person: STUDENT_PERSON,
        steps: [],
        view,
        page: 0,
        pages: 1,
      });
      expect(actionNames(screen)).toEqual(['profile', 'toStudent']);
    },
  );

  test('«⬅️ К студенту» — прогресс этой записи', async () => {
    const screen = await open(worldOf(history(2)).kit());

    const outcome = await act(screen, 'toStudent');

    expect(outcome).toEqual(
      movedTo('studyProgress', { studentId: STUDENT_RECORD }),
    );
  });
});

describe('история шагов — режимы', () => {
  const at = (extra: Record<string, unknown> = {}) => ({
    streamId: STREAM,
    studentId: STUDENT_RECORD,
    ...extra,
  });

  test('по умолчанию — по 10 шагов: ни дня, ни недели в данных; кнопка этого режима скрыта, две другие есть', async () => {
    const screen = await open(worldOf(history(3)).kit());

    expect(dataOf(screen).view).toBe('steps');
    expect(dataOf(screen).day).toBeUndefined();
    expect(dataOf(screen).week).toBeUndefined();
    expect(actionNames(screen)).not.toContain('bySteps');
    expect(actionNames(screen)).toEqual(
      expect.arrayContaining(['byDay', 'byWeek']),
    );
  });

  test.each([
    ['day', 'byDay'],
    ['week', 'byWeek'],
  ] as const)('в режиме %s скрыта только его кнопка', async (view, own) => {
    const screen = await openIn(worldOf(history(3)).kit(), view);

    const modes = actionNames(screen).filter((name) => name.startsWith('by'));
    expect(modes).toHaveLength(2);
    expect(modes).not.toContain(own);
  });

  test('смена режима — адрес режима без страницы; «по 10 шагов» — канонический адрес без режима', async () => {
    const steps = await open(worldOf(history(25)).kit(), 1);
    const day = await openIn(worldOf(history(25)).kit(), 'day', 1);

    expect(await act(steps, 'byDay')).toEqual(
      movedTo('studentHistory', at({ view: 'day' })),
    );
    expect(await act(steps, 'byWeek')).toEqual(
      movedTo('studentHistory', at({ view: 'week' })),
    );
    expect(await act(day, 'bySteps')).toEqual(movedTo('studentHistory', at()));
  });

  test('по дням: страница — день выдачи, свежий сверху; день больше 10 шагов делится на части', async () => {
    const kit = () => worldOf(history(25)).kit();

    const first = await openIn(kit(), 'day');
    const second = await openIn(kit(), 'day', 1);
    const third = await openIn(kit(), 'day', 2);

    expect(dataOf(first)).toMatchObject({
      view: 'day',
      day: { date: '2026-12-02', part: 0, parts: 2 },
      page: 0,
      pages: 3,
    });
    expect(issuedOf(first)).toEqual(newestFirst(16, 25));
    expect(dataOf(second).day).toEqual({
      date: '2026-12-02',
      part: 1,
      parts: 2,
    });
    expect(issuedOf(second)).toEqual(newestFirst(11, 15));
    expect(dataOf(third).day).toEqual({
      date: '2026-12-01',
      part: 0,
      parts: 1,
    });
    expect(issuedOf(third)).toEqual(newestFirst(1, 10));
    expect(dataOf(first).week).toBeUndefined();
  });

  test('по дням: листание сохраняет режим; адрес за концом — последний день', async () => {
    const first = await openIn(worldOf(history(25)).kit(), 'day');
    const beyond = await openIn(worldOf(history(25)).kit(), 'day', 9);

    expect(await act(first, 'next')).toEqual(
      movedTo('studentHistory', at({ view: 'day', page: 1 })),
    );
    expect(dataOf(beyond).page).toBe(2);
    expect(await act(beyond, 'prev')).toEqual(
      movedTo('studentHistory', at({ view: 'day', page: 1 })),
    );
  });

  test('по неделям: страница — неделя с понедельника, свежая сверху; шагов в данных нет', async () => {
    const world = worldOf([
      entry(1),
      entry(2, { credited: true, studyMs: undefined }),
      entry(3),
      entry(131),
      entry(132, { completedAt: undefined, studyMs: undefined }),
    ]);

    const fresh = await openIn(world.kit(), 'week');
    const older = await openIn(world.kit(), 'week', 1);

    expect(dataOf(fresh)).toMatchObject({
      steps: [],
      view: 'week',
      page: 0,
      pages: 2,
      week: {
        from: '2026-12-07',
        to: '2026-12-13',
        days: [
          {
            date: '2026-12-07',
            issued: 2,
            completed: 1,
            credited: 0,
            studyMs: 20 * MINUTE,
          },
        ],
      },
    });
    expect(dataOf(older).week).toEqual({
      from: '2026-11-30',
      to: '2026-12-06',
      days: [
        {
          date: '2026-12-01',
          issued: 3,
          completed: 3,
          credited: 1,
          studyMs: 40 * MINUTE,
        },
      ],
    });
    expect(dataOf(fresh).day).toBeUndefined();
  });

  test('по неделям: выдача — по дню выдачи, прохождение и время — по дню прохождения; дни от понедельника', async () => {
    // Шаг 10 выдан 01.12 в 23:00 местного, пройден 02.12 в 00:00
    const screen = await openIn(worldOf([entry(10), entry(11)]).kit(), 'week');

    expect(dataOf(screen).week?.days).toEqual([
      {
        date: '2026-12-01',
        issued: 1,
        completed: 0,
        credited: 0,
        studyMs: 0,
      },
      {
        date: '2026-12-02',
        issued: 1,
        completed: 2,
        credited: 0,
        studyMs: 40 * MINUTE,
      },
    ]);
  });
});
