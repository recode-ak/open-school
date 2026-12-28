import { describe, expect, test } from 'bun:test';
import {
  GetStudentInStreamUcDef,
  type NavigationTree,
  type StudentView,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StudyProgressScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  FINISHED_TREE,
  LearningWorld,
  MENTOR,
  NO_PACE,
  type RecordState,
  refuse,
  STUDENT,
  STUDENT_RECORD,
  type StudyPace,
  streamId,
  subjectContext,
  TIMED_PACE,
  treeAtStep,
  VIEWER,
  type WorldSessions,
  type WorldWatch,
} from '../learning-world.test-kit';

// Код общего экрана прогресса студента: адрес — запись
// студента `{ studentId }`, поток берётся из прогресса. Видят все: аудитория
// считается по ответам UC — `student` (`getStudentInStream` вернул эту же
// запись), `mentor` (`canManage` потока записи), `guest` (прочие: посторонний,
// организатор, ментор другого потока, однокурсник на чужой записи). Прогресс
// читает один раз `getStudentProgress` (числа переносит домен, экран чистит
// названия проекта и урока; проценты и подписи — дело вида), состояние записи
// — одно на хаб и экран, «ждёт итога» — признак домена. Студент не получает
// имени (оно у него есть) и `getUsersByIds` не читает; остальные — получают.
// Тесты `пример <имя>:` сверяют загрузку с самим `examples.<имя>.data` — в том
// числе состояние записи (`StudyRecordStates`), строки статуса (`StudyStatus`)
// и признаки исхода: правила — в `frontend/app` и домене, здесь их стык.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const TITLE = 'Fullstack JavaScript — осень';
const NAME = 'Алия Сеитова';
const UNKNOWN_RECORD = '00000000-0000-4000-8000-0000000e0099';

type OutcomeSign = StudentView['outcome']['signs'][number];

type Viewer = 'student' | 'mentor' | 'guest';

const SUBJECTS: Readonly<Record<Viewer, string>> = {
  student: STUDENT,
  mentor: MENTOR,
  guest: VIEWER,
};

const open = (
  kit: RuntimeKit,
  subject: string = STUDENT,
  studentId: string = STUDENT_RECORD,
) =>
  kit.runtime.open(
    StudyProgressScreenDef.at({ studentId }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Данные экрана в форме, которую фиксируют тесты (поля, не описанные тестом, не проверяются). */
type Data = {
  readonly audience: Viewer;
  readonly streamId: string;
  readonly student: {
    readonly name?: string;
    readonly state: string;
    readonly signs?: readonly OutcomeSign[];
  };
  readonly status?: {
    readonly kind: string;
    readonly days?: number;
    readonly lastDay?: string;
  };
  readonly pauses?: {
    readonly count: number;
    readonly days: number;
    readonly termDays: number;
  };
  readonly lastActivity?: { readonly hours: number };
  readonly progress: Record<string, unknown> & {
    readonly sessions: WorldSessions;
  };
};

const dataOf = (screen: Opened): Data => screen.view().data as unknown as Data;

/** Судьба записи: состояние домена и дерево, при которых экран показывает `state`. */
type Fate =
  | 'studying'
  | 'programDone'
  | 'advanced'
  | 'notAdvanced'
  | 'unfinished'
  | 'left';

const FATES: Readonly<
  Record<Fate, { record: RecordState; tree: NavigationTree }>
> = {
  studying: { record: 'active', tree: treeAtStep(4) },
  programDone: { record: 'active', tree: FINISHED_TREE },
  advanced: { record: 'advanced', tree: FINISHED_TREE },
  notAdvanced: { record: 'not_advanced', tree: FINISHED_TREE },
  unfinished: { record: 'unfinished', tree: treeAtStep(4) },
  left: { record: 'closed', tree: treeAtStep(3) },
};

/**
 * Мир записи студента потока 1 глазами `viewer`: студент — запись его, ментор —
 * `canManage` и записи нет, гость — записи нет.
 */
const worldOf = (
  viewer: Viewer,
  fate: Fate = 'studying',
  pace: StudyPace = TIMED_PACE,
): LearningWorld => {
  const { record, tree } = FATES[fate];
  const world = new LearningWorld()
    .withProgram(
      viewer === 'mentor'
        ? { title: TITLE, canManage: true }
        : { title: TITLE },
    )
    .withRecord(STUDENT, STREAM, record)
    .withTree(tree)
    .withPace(pace)
    .withPerson(STUDENT, NAME);
  return viewer === 'student' ? world : world.withViewerRecord('none');
};

/** Мир студента потока 1 с названием: дерево, темп и состояние записи. */
const studentWorld = (
  tree = treeAtStep(4),
  pace: StudyPace = TIMED_PACE,
  state: 'active' | 'closed' = 'active',
): LearningWorld =>
  new LearningWorld()
    .withProgram({ title: TITLE })
    .withRecord(STUDENT, STREAM, state)
    .withTree(tree)
    .withPace(pace);

/** Пауза примера `paused`: вторая в потоке, идёт по 27 мая. */
const PAUSED_27_MAY = {
  count: 2,
  days: 18,
  termDays: 30,
  leftDays: 12,
  offer: 'extend' as const,
  current: {
    lastDay: '2027-05-27',
    until: Date.UTC(2027, 4, 27, 19),
    number: 2,
    extensions: 0,
  },
};

/** Карточка прогресса, из которой код экрана получает данные примера: обратная к статусу. */
const watchOf = (data: Data): WorldWatch => {
  const hours = data.lastActivity?.hours ?? 0;
  const hoursSinceLastStudy = data.lastActivity?.hours;
  switch (data.status?.kind) {
    case 'idle':
    case 'slowPace':
      return {
        lagLevel: 'lagging',
        hoursSinceLastActivity: hours,
        ...(hoursSinceLastStudy === undefined ? {} : { hoursSinceLastStudy }),
      };
    case 'longIdle':
      return {
        lagLevel: 'critical',
        hoursSinceLastActivity: hours,
        ...(hoursSinceLastStudy === undefined ? {} : { hoursSinceLastStudy }),
      };
    default:
      return {
        lagLevel: 'on_track',
        hoursSinceLastActivity: hours,
        ...(hoursSinceLastStudy === undefined ? {} : { hoursSinceLastStudy }),
      };
  }
};

describe('прогресс студента — примеры и загрузка', () => {
  type Load = {
    readonly name: string;
    readonly what: string;
    readonly viewer: Viewer;
    /** Состояния, в которых пример допустим: пример сам называет своё. */
    readonly states: readonly Fate[];
    readonly world: (fate: Fate) => LearningWorld;
  };

  const forViewer = (viewer: Viewer) => (fate: Fate) => worldOf(viewer, fate);

  /** По одной строке на пример: мир, в котором загрузка обязана дать данные примера. */
  const LOADS: readonly Load[] = [
    {
      name: 'full',
      what: 'шаг 4 текущий: проект и урок текущие, темп посчитан, дата записи',
      viewer: 'student',
      states: ['studying'],
      world: () => studentWorld(),
    },
    {
      name: 'noCurrent',
      what: 'программа пройдена — текущего проекта и урока нет, ждёт итога',
      viewer: 'student',
      states: ['programDone'],
      world: () => studentWorld(FINISHED_TREE),
    },
    {
      name: 'noTime',
      what: 'ни один шаг не завершён — медианы нет, диапазоны нулевые',
      viewer: 'student',
      states: ['studying'],
      world: () => studentWorld(treeAtStep(1), NO_PACE),
    },
    {
      name: 'withSessions',
      what: 'двенадцать занятий, из десяти закрытых три — не самим: sessions из карточки как есть',
      viewer: 'student',
      states: ['studying'],
      world: () => studentWorld(),
    },
    {
      name: 'noClosed',
      what: 'занятия есть, закрытых не восстановленных нет — закрытых 0, число остаётся',
      viewer: 'student',
      states: ['studying'],
      world: () => studentWorld(),
    },
    {
      name: 'noSessions',
      what: 'занятий ещё не было — count: 0 и закрытых нет',
      viewer: 'student',
      states: ['studying'],
      world: () => studentWorld(treeAtStep(2), NO_PACE),
    },
    {
      name: 'paused',
      what: 'на паузе по 27 мая: «на паузе по» вместо отставания, паузы в потоке',
      viewer: 'student',
      states: ['studying'],
      world: () => studentWorld().withPause(PAUSED_27_MAY),
    },
    {
      name: 'guestStudying',
      what: 'гость, запись учится: имя и прогресс — те же числа, что у студента',
      viewer: 'guest',
      states: ['studying'],
      world: forViewer('guest'),
    },
    {
      name: 'guestProgramDone',
      what: 'гость, программа пройдена, итога нет',
      viewer: 'guest',
      states: ['programDone'],
      world: forViewer('guest'),
    },
    {
      name: 'guestLeft',
      what: 'гость, запись закрыта (ушёл) — прогресс виден, как у живой',
      viewer: 'guest',
      states: ['left'],
      world: forViewer('guest'),
    },
    {
      name: 'mentorStudying',
      what: 'ментор потока, запись учится',
      viewer: 'mentor',
      states: ['studying'],
      world: forViewer('mentor'),
    },
    {
      name: 'mentorProgramDone',
      what: 'ментор потока, программа пройдена, итога нет',
      viewer: 'mentor',
      states: ['programDone'],
      world: forViewer('mentor'),
    },
    {
      name: 'mentorOutcome',
      what: 'ментор потока, итог по модулю поставлен',
      viewer: 'mentor',
      states: ['advanced', 'notAdvanced', 'unfinished'],
      world: forViewer('mentor'),
    },
    {
      name: 'mentorLeft',
      what: 'ментор потока, запись закрыта (ушёл)',
      viewer: 'mentor',
      states: ['left'],
      world: forViewer('mentor'),
    },
  ];

  /** Примеры экрана по имени: данные и параметры берём из самих примеров. */
  const examples: Record<string, { params: unknown; data: unknown }> =
    StudyProgressScreenDef.examples;

  for (const load of LOADS) {
    test(`пример ${load.name}: ${load.what}`, async () => {
      const example = examples[load.name];
      expect(example).toBeDefined();
      expect(example?.params).toEqual({ studentId: STUDENT_RECORD });
      const data = example?.data as Data;
      expect(data.audience).toBe(load.viewer);
      expect(load.states as readonly string[]).toContain(data.student.state);
      if (load.viewer === 'student') {
        expect('name' in data.student).toBe(false);
      } else {
        expect(data.student.name).toBe(NAME);
      }

      const days = data.progress.days;
      const base = load
        .world(data.student.state as Fate)
        .withWatch(watchOf(data))
        .withSessions(data.progress.sessions)
        .withSigns(data.student.signs ?? []);
      const world = typeof days === 'number' ? base.withDays(days) : base;
      const screen = await open(world.kit(), SUBJECTS[load.viewer]);

      expect(screen.view().status).toBe('ready');
      expect(screen.view().data).toStrictEqual(data);
    });
  }
});

describe('прогресс студента — аудитория и чтения', () => {
  test('студент: три чтения — прогресс по записи из адреса, поток записи и своя запись; имени и профиля нет', async () => {
    const kit = studentWorld().kit();

    const screen = await open(kit);

    expect(kit.ucs.names().sort()).toEqual(
      ['getStream', 'getStudentInStream', 'getStudentProgress'].sort(),
    );
    expect(kit.ucs.calls).toHaveLength(3);
    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toMatchObject([{ studentId: STUDENT_RECORD }]);
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toMatchObject([
      { streamId: STREAM },
    ]);
    const data = dataOf(screen);
    expect(data.audience).toBe('student');
    expect(data.streamId).toBe(STREAM);
    expect('name' in data.student).toBe(false);
  });

  test('ментор потока: аудитория mentor, имя студента из getUsersByIds одним чтением, прогресс и поток — по одному', async () => {
    const kit = worldOf('mentor').kit();

    const screen = await open(kit, MENTOR);

    const names = kit.ucs.names();
    expect(screen.view().status).toBe('ready');
    expect(names.filter((name) => name === 'getStudentProgress')).toHaveLength(
      1,
    );
    expect(names.filter((name) => name === 'getStream')).toHaveLength(1);
    expect(names.filter((name) => name === 'getUsersByIds')).toHaveLength(1);
    expect(names).toHaveLength(3);
    expect(
      callsOf(kit, 'getUsersByIds').map((call) => call.input),
    ).toMatchObject([{ userIds: [STUDENT] }]);
    const data = dataOf(screen);
    expect(data.audience).toBe('mentor');
    expect(data.streamId).toBe(STREAM);
    expect(data.student.name).toBe(NAME);
  });

  test.each([
    [
      'посторонний, организатор или ментор другого потока: canManage = false, записи в потоке нет',
      'none',
    ],
    ['студент того же потока на чужой записи', 'other'],
  ] as const)(
    'гость — %s: аудитория guest, четыре чтения, имя студента есть',
    async (_title, viewerRecord) => {
      const kit = worldOf('guest').withViewerRecord(viewerRecord).kit();

      const screen = await open(kit, VIEWER);

      expect(kit.ucs.names().sort()).toEqual(
        [
          'getStream',
          'getStudentInStream',
          'getStudentProgress',
          'getUsersByIds',
        ].sort(),
      );
      expect(kit.ucs.calls).toHaveLength(4);
      const data = dataOf(screen);
      expect(data.audience).toBe('guest');
      expect(data.student.name).toBe(NAME);
      expect(actionNames(screen)).toEqual(['toStream', 'history', 'mainMenu']);
    },
  );

  test('ментор: профиля студента нет — имени в данных нет, экран открыт', async () => {
    const kit = new LearningWorld()
      .withProgram({ title: TITLE, canManage: true })
      .withRecord(STUDENT, STREAM)
      .withTree(treeAtStep(4))
      .withViewerRecord('none')
      .kit();

    const screen = await open(kit, SUBJECTS.mentor);

    expect(screen.view().status).toBe('ready');
    expect('name' in dataOf(screen).student).toBe(false);
  });
});

describe('прогресс студента — отказы', () => {
  test('ответ getStudentProgress без progress (снимок не прочитан) — отказ «поток не найден»', async () => {
    const kit = studentWorld().withProgressGone().kit();

    const screen = await open(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STREAM_NOT_FOUND' },
    });
  });
});

describe('прогресс студента — отказ чтения своей записи', () => {
  test('polis молчит — отказ, а не вид гостя', async () => {
    const kit = studentWorld().kit();
    kit.ucs.answer(
      GetStudentInStreamUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect((await open(kit)).view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  test('прочий отказ — экран открыт гостю', async () => {
    const kit = studentWorld().kit();
    kit.ucs.answer(
      GetStudentInStreamUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(dataOf(await open(kit)).audience).toBe('guest');
  });
});

describe('прогресс студента — действия', () => {
  /** Набор кнопок по зрителю и судьбе записи: «К учёбе» — студенту, «Итог» — ментору не выбывшего. */
  const SETS: readonly (readonly [Viewer, Fate, readonly string[]])[] = [
    ['student', 'studying', ['toStudy', 'toStream', 'history', 'mainMenu']],
    ['mentor', 'studying', ['toStream', 'result', 'history', 'mainMenu']],
    ['mentor', 'notAdvanced', ['toStream', 'result', 'history', 'mainMenu']],
    ['mentor', 'unfinished', ['toStream', 'result', 'history', 'mainMenu']],
    ['mentor', 'left', ['toStream', 'history', 'mainMenu']],
    ['guest', 'studying', ['toStream', 'history', 'mainMenu']],
  ];

  test.each(SETS)('%s, запись «%s»: кнопки %j', async (viewer, fate, names) => {
    const screen = await open(worldOf(viewer, fate).kit(), SUBJECTS[viewer]);

    expect(actionNames(screen)).toEqual([...names]);
  });

  test('«К учёбе» студента — запись этого потока в хабе, поток из данных, а не из адреса', async () => {
    const screen = await open(studentWorld().kit());

    expect(await screen.act({ action: 'toStudy', revision: 1, trace })).toEqual(
      movedTo('studyHub', { streamId: STREAM }),
    );
  });

  test('«Поток» — карточка потока записи', async () => {
    const screen = await open(worldOf('guest').kit(), VIEWER);

    expect(
      await screen.act({ action: 'toStream', revision: 1, trace }),
    ).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });

  test('ментор: «Итог» — переход на экран итога с потоком и записью студента', async () => {
    const screen = await open(worldOf('mentor').kit(), MENTOR);

    expect(await screen.act({ action: 'result', revision: 1, trace })).toEqual(
      movedTo('studentOutcome', {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
      }),
    );
  });

  test('«История шагов» — переход на историю с потоком из данных и записью студента из адреса', async () => {
    const screen = await open(worldOf('guest', 'programDone').kit(), VIEWER);

    expect(await screen.act({ action: 'history', revision: 1, trace })).toEqual(
      movedTo('studentHistory', {
        streamId: STREAM,
        studentId: STUDENT_RECORD,
      }),
    );
  });
});

describe('прогресс студента — двери без параметров', () => {
  test.each([['mainMenu', { kind: 'exited', exit: 'mainMenu' }]] as const)(
    'дверь «%s» → выход',
    async (action, expected) => {
      const screen = await open(studentWorld().kit());

      expect(await screen.act({ action, revision: 1, trace })).toEqual(
        expected,
      );
    },
  );
});
