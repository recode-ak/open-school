import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { StepCompletionDcs } from './step-completion.dcs';
import { StreamAr } from './stream/stream.ar';
import {
  MENTOR,
  STREAM,
  stored as streamStored,
} from './stream/stream.fixture';
import type { StreamPolisStep } from './stream-polis.types';
import { StudentAr } from './student/student.ar';
import {
  completed,
  issued,
  openSession,
  STUDENT,
  stored,
  T0,
  T1,
  USER,
} from './student/student.fixture';
import type { StudentState, StudyLinks } from './student/student.state';
import { StudyGoalsDcs } from './study-goals.dcs';

const POLIS = testUuid(900);
const [CARD, SHOP] = [testUuid(1), testUuid(2)];
const [HEADER, FOOTER, CART] = [testUuid(11), testUuid(12), testUuid(13)];
const [H1, H2, F1, C1] = [
  testUuid(21),
  testUuid(22),
  testUuid(23),
  testUuid(24),
];
const lesson = (lessonId: string, lessonTitle: string, stepIds: string[]) => ({
  lessonId,
  lessonTitle,
  stepIds,
});
const card = {
  projectId: CARD,
  projectTitle: 'Сайт-визитка',
  lessons: [
    lesson(HEADER, 'Вёрстка шапки', [H1, H2]),
    lesson(FOOTER, 'Подвал', [F1]),
  ],
};
const shop = {
  projectId: SHOP,
  projectTitle: 'Магазин',
  lessons: [lesson(CART, 'Корзина', [C1])],
};

const [STUDENT_1, STUDENT_2] = [testUuid(101), testUuid(102)];
const [CARD_1, CARD_2, SHOP_1] = [testUuid(201), testUuid(202), testUuid(301)];
const ids = {
  polisId: POLIS,
  studentGoalId: (_: string, n: number) => testUuid(100 + n),
  studyGoalId: (_: string, projectId: string, n: number) =>
    testUuid((projectId === CARD ? 200 : 300) + n),
};
const streamOf = (
  contentSnapshot = [card, shop],
  status: 'active' | 'enrollment' = 'active',
) => StreamAr.restore(streamStored(status, { contentSnapshot }));
const record = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore(
    stored(status, {
      currentStepId: H1,
      steps: [issued(H1, T0)],
      studySessions: [openSession(T0)],
      ...extra,
    }),
  );
const dcs = (stream = streamOf(), name = 'Айгерим') =>
  new StudyGoalsDcs({ stream, ids, names: new Map([[USER, name]]) });
const goal = (projects: StudyLinks['goals'][number]['projects']) => ({
  goalId: STUDENT_1,
  projects,
});
/** Учится в уроке «Вёрстка шапки», в polis всё открыто. */
const inHeader = {
  goals: [goal([{ goalId: CARD_1, projectId: CARD }])],
  lesson: { lessonId: HEADER, since: T0 },
} satisfies Partial<StudentState>;
const inFooter = {
  ...inHeader,
  lesson: { lessonId: FOOTER, since: T0 },
  currentStepId: F1,
  steps: [completed(H1, T0, T0), completed(H2, T0, T0), issued(F1, T0)],
} satisfies Partial<StudentState>;
const inCart = {
  goals: [
    goal([
      { goalId: CARD_1, projectId: CARD, closed: true },
      { goalId: SHOP_1, projectId: SHOP },
    ]),
  ],
  lesson: { lessonId: CART, since: T0 },
  currentStepId: C1,
  steps: [
    completed(H1, T0, T0),
    completed(H2, T0, T0),
    completed(F1, T0, T0),
    issued(C1, T0),
  ],
} satisfies Partial<StudentState>;

const calls = (steps: readonly StreamPolisStep[]) =>
  steps.map(({ name, input }) => ({ [name]: input }));
/** Ссылки записи, если сделаны все шаги. */
const linksAfter = (steps: readonly StreamPolisStep[]) =>
  steps.at(-1)?.study?.links;
const key = (lessonId: string) => `${STUDENT}:${lessonId}`;
const openLesson = (
  lessonId: string,
  title: string,
  goalId: string,
  since: number,
) => ({
  openAppTask: {
    kind: 'study.lesson',
    key: key(lessonId),
    text: `Урок «${title}»`,
    refs: { streamId: STREAM, studentId: STUDENT, lessonId },
    personIds: [USER],
    polisId: POLIS,
    goalId,
    since,
    quiet: true,
  },
});
const startGoal = (projectId: string) => ({ startGoal: { projectId } });
const closeLesson = (lessonId: string, outcome: 'done' | 'cancelled') => ({
  closeAppTask: { kind: 'study.lesson', key: key(lessonId), outcome },
});
const complete = (student: StudentAr, stepId: string, stream = streamOf()) => {
  expectOk(new StepCompletionDcs(stream, student).completeStep(stepId, T1));
  return student;
};

describe('StudyGoalsDcs: учится', () => {
  it('ничего ещё не заведено — цель студента, проект и урок', () => {
    const steps = dcs().bring(record('active'));

    expect(calls(steps)).toEqual([
      {
        createProject: {
          projectId: STUDENT_1,
          polisId: POLIS,
          managerId: MENTOR,
          name: 'Айгерим — учёба',
          result: 'Пройти программу потока: 2 учебных проекта, 3 урока',
        },
      },
      {
        addGoal: {
          goalId: STUDENT_1,
          projectId: CARD_1,
          managerId: MENTOR,
          name: 'Сайт-визитка',
          result: 'Пройти учебный проект «Сайт-визитка», 2 урока',
        },
      },
      startGoal(CARD_1),
      openLesson(HEADER, 'Вёрстка шапки', CARD_1, T0),
    ]);
    expect(steps.every(({ by }) => by === undefined)).toBe(true);
  });

  it('каждый шаг знает ссылки записи, когда он сделан', () => {
    const steps = dcs().bring(record('active'));

    expect(steps.map(({ study }) => study)).toEqual([
      { studentId: STUDENT, links: { goals: [goal([])] } },
      { studentId: STUDENT, links: { goals: inHeader.goals } },
      { studentId: STUDENT, links: { goals: inHeader.goals } },
      { studentId: STUDENT, links: inHeader },
    ]);
  });

  it('имени нет — «Без имени»', () => {
    const [first] = dcs(streamOf(), '').bring(record('active'));

    expect(first?.input).toMatchObject({ name: 'Без имени — учёба' });
  });

  it('всё уже открыто — писать нечего', () => {
    expect(dcs().bring(record('active', inHeader))).toEqual([]);
  });

  it('шаг внутри урока — писать нечего', () => {
    const student = complete(record('active', inHeader), H1);

    expect(dcs().bring(student)).toEqual([]);
  });

  it('закончен урок — закрыть его и открыть следующий', () => {
    const student = complete(
      record('active', {
        ...inHeader,
        currentStepId: H2,
        steps: [completed(H1, T0, T0), issued(H2, T0)],
      }),
      H2,
    );
    const steps = dcs().bring(student);

    expect(calls(steps)).toEqual([
      closeLesson(HEADER, 'done'),
      openLesson(FOOTER, 'Подвал', CARD_1, T1),
    ]);
    expect(steps[0]?.study?.links).toEqual({ goals: inHeader.goals });
    expect(linksAfter(steps)).toEqual({
      goals: inHeader.goals,
      lesson: { lessonId: FOOTER, since: T1 },
    });
  });

  it('закончен проект — выполнить его, завести следующий, открыть его урок', () => {
    const steps = dcs().bring(complete(record('active', inFooter), F1));

    expect(calls(steps)).toEqual([
      closeLesson(FOOTER, 'done'),
      {
        completeProject: {
          projectId: CARD_1,
          words: 'Проект пройден, 2 урока',
        },
      },
      {
        addGoal: {
          goalId: STUDENT_1,
          projectId: SHOP_1,
          managerId: MENTOR,
          name: 'Магазин',
          result: 'Пройти учебный проект «Магазин», 1 урок',
        },
      },
      startGoal(SHOP_1),
      openLesson(CART, 'Корзина', SHOP_1, T1),
    ]);
    expect(linksAfter(steps)).toEqual({
      goals: inCart.goals,
      lesson: { lessonId: CART, since: T1 },
    });
  });

  it('пройдена программа — цель студента открыта до исхода', () => {
    const steps = dcs().bring(complete(record('active', inCart), C1));

    expect(calls(steps)).toEqual([
      closeLesson(CART, 'done'),
      {
        completeProject: {
          projectId: SHOP_1,
          words: 'Проект пройден, 1 урок',
        },
      },
    ]);
    expect(linksAfter(steps)?.goals[0]?.closed).toBeUndefined();
  });

  it('зачислен и ждёт запуска — целей нет', () => {
    const waiting = record('enrolled', { steps: [] });

    expect(dcs(streamOf(undefined, 'enrollment')).bring(waiting)).toEqual([]);
  });

  it('заявка — целей нет', () => {
    expect(dcs().bring(record('requested', { steps: [] }))).toEqual([]);
  });

  it('шага нет в программе — место неизвестно, писать нечего', () => {
    const lost = record('active', { ...inHeader, currentStepId: testUuid(99) });

    expect(dcs().bring(lost)).toEqual([]);
  });
});

describe('StudyGoalsDcs: программу обновили', () => {
  it('хранимого урока в программе нет — cancelled, проект остановлен', () => {
    const steps = dcs(streamOf([shop])).bring(
      record('active', {
        ...inHeader,
        currentStepId: C1,
        steps: [issued(C1, T1)],
      }),
    );

    expect(calls(steps).slice(0, 2)).toEqual([
      closeLesson(HEADER, 'cancelled'),
      { stopProject: { projectId: CARD_1, reason: 'Программу обновили' } },
    ]);
  });

  it('ушёл дальше, а проект не пройден — остановлен со счётом', () => {
    const steps = dcs().bring(
      record('active', {
        ...inHeader,
        currentStepId: C1,
        steps: [completed(H1, T0, T0), completed(H2, T0, T0), issued(C1, T1)],
      }),
    );

    expect(calls(steps).slice(0, 2)).toEqual([
      closeLesson(HEADER, 'done'),
      {
        stopProject: {
          projectId: CARD_1,
          reason: 'Программу обновили, пройден 1 урок из 2',
        },
      },
    ]);
  });

  it('дополнили пройденный проект — новая цель проекта', () => {
    const [closed] = inCart.goals;
    const steps = dcs().bring(
      record('active', {
        goals: closed && [closed],
        currentStepId: F1,
        steps: [completed(H1, T0, T0), completed(H2, T0, T0), issued(F1, T1)],
      }),
    );

    expect(calls(steps).slice(-3, -1)).toMatchObject([
      { addGoal: { projectId: CARD_2, name: 'Сайт-визитка' } },
      startGoal(CARD_2),
    ]);
  });

  it('урок без шагов в счёт не идёт', () => {
    const empty = lesson(testUuid(14), 'Пустой', []);
    const padded = { ...shop, lessons: [...shop.lessons, empty] };
    const [first] = dcs(streamOf([card, padded])).bring(record('active'));

    expect(first?.input).toMatchObject({
      result: 'Пройти программу потока: 2 учебных проекта, 3 урока',
    });
  });
});

describe('StudyGoalsDcs: больше не учится', () => {
  const left = (
    gone: { by: 'self' | 'platform' | 'mentor'; idleDays?: number },
    links: Partial<StudentState> = inFooter,
  ) =>
    record('abandoned', {
      ...links,
      stays: [{ from: T0, came: 'self', gone: { at: T1, ...gone } }],
    });

  it('ушёл сам — урок, проект и цель студента, у каждой свой счёт', () => {
    const steps = dcs().bring(left({ by: 'self' }));

    expect(calls(steps)).toEqual([
      closeLesson(FOOTER, 'cancelled'),
      {
        stopProject: {
          projectId: CARD_1,
          reason: 'Ушёл сам, пройден 1 урок из 2',
        },
      },
      {
        stopProject: {
          projectId: STUDENT_1,
          reason: 'Ушёл сам, пройден 1 урок из 3',
        },
      },
    ]);
    expect(linksAfter(steps)).toEqual({
      goals: [
        {
          ...goal([{ goalId: CARD_1, projectId: CARD, closed: true }]),
          closed: true,
        },
      ],
    });
  });

  it.each([
    [
      'снят за простой',
      { by: 'platform', idleDays: 21 },
      '21 день без занятий',
    ],
    ['кто — неизвестно', { by: 'mentor' }, 'Участие в потоке закончено'],
  ] as const)('%s', (_, gone, words) => {
    expect(calls(dcs().bring(left(gone))).at(-1)).toEqual({
      stopProject: {
        projectId: STUDENT_1,
        reason: `${words}, пройден 1 урок из 3`,
      },
    });
  });

  it('целей нет — закрывать нечего', () => {
    expect(dcs().bring(left({ by: 'self' }, {}))).toEqual([]);
  });

  it('вернулся — новая цель студента', () => {
    const steps = dcs().bring(
      record('active', {
        ...inFooter,
        lesson: undefined,
        goals: [
          {
            goalId: STUDENT_1,
            closed: true,
            projects: [{ goalId: CARD_1, projectId: CARD, closed: true }],
          },
        ],
      }),
    );

    expect(calls(steps)).toMatchObject([
      { createProject: { projectId: STUDENT_2 } },
      { addGoal: { goalId: STUDENT_2, projectId: CARD_2 } },
      startGoal(CARD_2),
      { openAppTask: { goalId: CARD_2 } },
    ]);
  });

  it('исход раньше конца — остановлено всё', () => {
    const steps = dcs().bring(record('unfinished', inFooter));

    expect(calls(steps)).toEqual([
      closeLesson(FOOTER, 'cancelled'),
      {
        stopProject: {
          projectId: CARD_1,
          reason: 'Поток завершён, пройден 1 урок из 2',
        },
      },
      {
        stopProject: {
          projectId: STUDENT_1,
          reason: 'Поток завершён, пройден 1 урок из 3',
        },
      },
    ]);
  });

  it('исход после всей программы — цель студента выполнена', () => {
    const student = record('advanced', {
      ...inCart,
      lesson: undefined,
      goals: [goal([{ goalId: SHOP_1, projectId: SHOP, closed: true }])],
      steps: [H1, H2, F1, C1].map((it) => completed(it, T0, T0)),
    });

    expect(calls(dcs().bring(student))).toEqual([
      {
        completeProject: {
          projectId: STUDENT_1,
          words: 'Программа пройдена, 3 урока',
        },
      },
    ]);
  });
});

describe('StudyGoalsDcs: строка для сверки', () => {
  it('открытый урок учащегося — его задача', () => {
    const { quiet, kind, ...task } = openLesson(
      HEADER,
      'Вёрстка шапки',
      CARD_1,
      T0,
    ).openAppTask;

    expect(dcs().lessonRow(record('active', inHeader))).toEqual(task);
  });

  it.each([
    ['урока в polis нет', streamOf(), record('active')],
    ['урока нет в программе', streamOf([shop]), record('active', inHeader)],
    ['не учится', streamOf(), record('abandoned', inHeader)],
  ])('%s — строки нет', (_, stream, student) => {
    expect(dcs(stream).lessonRow(student)).toBeUndefined();
  });
});

describe('StudyGoalsDcs: меняется ли урок', () => {
  it.each([
    ['внутри урока', record('active', inHeader), H1, false],
    ['последний шаг урока', record('active', inFooter), F1, true],
    ['последний шаг программы', record('active', inCart), C1, true],
  ])('%s', (_, student, stepId, moves) => {
    const after = complete(StudentAr.restore(student.snapshot()), stepId);

    expect(dcs().movesLesson(student, after)).toBe(moves);
  });
});

describe('StudyGoalsDcs: тексты', () => {
  it('служебные знаки и длина названий polis не роняют', () => {
    const wild = {
      ...card,
      projectTitle: `Сайт\t${'я'.repeat(600)}`,
      lessons: [lesson(HEADER, `Шапка\t${'ю'.repeat(600)}`, [H1, H2])],
    };
    const texts = dcs(streamOf([wild]), 'Ай\tгерим')
      .bring(record('active'))
      .flatMap(({ input }) => [
        'name' in input ? input.name : '',
        'text' in input ? input.text : '',
      ]);

    expect(texts.filter((it) => /\t/.test(it) || it.length > 500)).toEqual([]);
    expect(texts).toContain('Ай герим — учёба');
  });
});
