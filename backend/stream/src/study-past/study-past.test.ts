import { describe, expect, it } from 'bun:test';
import type { StudentState } from '@o-scl/domain/stream/testing';
import { testUuid } from 'dmg-core/testing';
import {
  C1,
  CARD,
  CART,
  F1,
  FOOTER,
  H1,
  H2,
  HEADER,
  PROGRAM,
  SHOP,
} from '../polis/study-program.fixture';
import { StudyPast } from './study-past';
import {
  ALL_DONE,
  ANNA,
  done,
  given,
  HEADER_DONE,
  IN_CART,
  ids,
  MENTOR,
  on,
  RECORD,
  STAY,
  STREAM,
  sourceOf,
  streamOf,
  studentOf,
} from './study-past.fixture';
import type { StudyPastSource } from './study-past.types';

// Прошлое переносят один раз и поправить нельзя: тест держит состав, дни, имена
// и то, что остановит запись. Правила состава — `study-goals.dcs.test.ts`.

const planOf = (extra: Partial<StudyPastSource> = {}) =>
  new StudyPast(sourceOf(extra)).plan();
const one = (
  status: StudentState['status'],
  steps: StudentState['steps'],
  extra: Partial<StudentState> = {},
) => planOf({ students: [studentOf(status, steps, extra)] });

const STUDENT_GOAL = ids.studentGoalId(RECORD, 1);
const goalOf = (projectId: string, n = 1) =>
  ids.studyGoalId(RECORD, projectId, n);
const key = (lessonId: string) => `${RECORD}:${lessonId}`;
const about = {
  polisId: ids.polisId,
  managerId: MENTOR,
  personId: ANNA,
  kind: 'study.lesson',
};
const lesson = (
  lessonId: string,
  title: string,
  from: string,
  to: string,
  outcome = 'done',
) => ({ key: key(lessonId), text: `Урок «${title}»`, from, to, outcome });
const cardDone = {
  uc: 'importGoal',
  input: {
    ...about,
    projectId: goalOf(CARD),
    goalId: STUDENT_GOAL,
    name: 'Сайт-визитка',
    result: 'Пройти учебный проект «Сайт-визитка», 2 урока',
    day: '2026-06-01',
    lessons: [
      lesson(HEADER, 'Вёрстка шапки', '2026-06-01', '2026-06-02'),
      lesson(FOOTER, 'Подвал', '2026-06-02', '2026-06-05'),
    ],
    closed: {
      outcome: 'completed',
      day: '2026-06-05',
      words: 'Проект пройден, 2 урока',
    },
  },
};
const studentGoal = (closed?: object) => ({
  uc: 'importGoal',
  input: {
    ...about,
    projectId: STUDENT_GOAL,
    name: 'Айгерим — учёба',
    result: 'Пройти программу потока: 2 учебных проекта, 3 урока',
    day: '2026-06-01',
    lessons: [],
    ...(closed && { closed }),
  },
});

describe('StudyPast — состав и дни', () => {
  it('учится: пройденный проект — с уроками, текущий — открыт, урок — задачей', () => {
    const { calls, links, problems } = planOf();

    expect(problems).toEqual([]);
    expect(calls as unknown[]).toEqual([
      studentGoal(),
      cardDone,
      {
        uc: 'addGoal',
        input: {
          goalId: STUDENT_GOAL,
          projectId: goalOf(SHOP),
          name: 'Магазин',
          result: 'Пройти учебный проект «Магазин», 1 урок',
          managerId: MENTOR,
          happened: { day: '2026-06-05', imported: true },
        },
      },
      { uc: 'startGoal', input: { projectId: goalOf(SHOP) } },
      {
        uc: 'openAppTask',
        input: {
          kind: 'study.lesson',
          key: key(CART),
          text: 'Урок «Корзина»',
          refs: { streamId: STREAM, studentId: RECORD, lessonId: CART },
          personIds: [ANNA],
          polisId: ids.polisId,
          goalId: goalOf(SHOP),
          since: on('2026-06-05'),
          quiet: true,
        },
      },
    ]);
    expect(links).toEqual([
      {
        studentId: RECORD,
        version: 5,
        links: {
          goals: [
            {
              goalId: STUDENT_GOAL,
              projects: [
                { goalId: goalOf(CARD), projectId: CARD, closed: true },
                { goalId: goalOf(SHOP), projectId: SHOP },
              ],
            },
          ],
          lesson: { lessonId: CART, since: on('2026-06-05') },
        },
      },
    ]);
  });

  it('учится посреди проекта: проект открыт и несёт пройденные уроки', () => {
    const { calls } = one('active', [...HEADER_DONE, given(F1, '2026-06-02')]);

    const { closed: _, ...card } = cardDone.input;
    expect(calls[1] as unknown).toEqual({
      uc: 'importGoal',
      input: { ...card, lessons: card.lessons.slice(0, 1) },
    });
    expect(calls.map(({ uc }) => uc)).toEqual([
      'importGoal',
      'importGoal',
      'openAppTask',
    ]);
  });

  it('ушёл посреди урока: урок отменён, проект и цель остановлены днём ухода', () => {
    const gone = {
      at: on('2026-06-20'),
      by: 'platform' as const,
      idleDays: 15,
    };
    const { calls, links } = one('abandoned', IN_CART, {
      stays: [{ ...STAY, gone }],
    });

    const day = '2026-06-20';
    expect(calls as unknown[]).toEqual([
      studentGoal({
        outcome: 'stopped',
        day,
        reason: '15 дней без занятий, пройдено 2 урока из 3',
      }),
      cardDone,
      {
        uc: 'importGoal',
        input: {
          ...about,
          projectId: goalOf(SHOP),
          goalId: STUDENT_GOAL,
          name: 'Магазин',
          result: 'Пройти учебный проект «Магазин», 1 урок',
          day: '2026-06-05',
          lessons: [lesson(CART, 'Корзина', '2026-06-05', day, 'cancelled')],
          closed: {
            outcome: 'stopped',
            day,
            reason: '15 дней без занятий, пройдено 0 уроков из 1',
          },
        },
      },
    ]);
    expect(links[0]?.links.lesson).toBeUndefined();
    expect(links[0]?.links.goals[0]?.closed).toBe(true);
  });

  describe('причина ухода: в polis её не было, а школа помнит', () => {
    const gone = { at: on('2026-06-20'), by: 'mentor' as const };
    const reasonsOf = (
      cause?: 'voluntary' | 'inactivity' | 'by_mentor',
      extra: Partial<StudentState> = {},
    ) =>
      one('abandoned', IN_CART, {
        stays: [{ ...STAY, gone }],
        ...(cause && { abandonDetails: { who: 'mentor', cause } }),
        ...extra,
      });

    it.each([
      ['voluntary', 'Ушёл сам'],
      ['inactivity', 'Долго без занятий'],
      ['by_mentor', 'Участие в потоке закончено'],
    ] as const)('%s — «%s» и общий счёт', (cause, words) => {
      const { calls, problems, causes } = reasonsOf(cause);

      expect(problems).toEqual([]);
      expect([calls[0]?.input, calls[2]?.input]).toMatchObject([
        { closed: { reason: `${words}, пройдено 2 урока из 3` } },
        { closed: { reason: `${words}, пройдено 0 уроков из 1` } },
      ]);
      const none = { voluntary: 0, inactivity: 0, by_mentor: 0 };
      expect(causes).toEqual({ ...none, [cause]: 1 });
    });

    it('дни без занятий записаны — говорим числом, как у живых', () => {
      const { calls, causes } = reasonsOf('inactivity', {
        stays: [{ ...STAY, gone: { ...gone, by: 'platform', idleDays: 15 } }],
      });

      expect(calls[0]?.input).toMatchObject({
        closed: { reason: '15 дней без занятий, пройдено 2 урока из 3' },
      });
      expect(causes.inactivity).toBe(1);
    });

    it('не записана — помеха, а не общая фраза', () => {
      expect(reasonsOf().problems).toEqual([
        `${RECORD}: причина ухода не записана`,
      ]);
    });

    it('вернулся после ухода со словами — помех нет', () => {
      const from = on('2026-06-25');
      const { problems } = one('active', IN_CART, {
        stays: [
          { ...STAY, gone: { ...gone, by: 'platform', idleDays: 15 } },
          { from, came: 'accepted', periodId: testUuid('второй') },
        ],
      });
      expect(problems).toEqual([]);
    });

    it('вернулся: причину прежнего ухода возврат стёр — помеха', () => {
      const from = on('2026-06-25');
      const { problems } = one('active', IN_CART, {
        stays: [
          { ...STAY, gone },
          { from, came: 'accepted', periodId: testUuid('второй') },
        ],
      });
      expect(problems).toEqual([`${RECORD}: причина ухода не записана`]);
    });

    it('исход и обновлённая программа — не уход: в счёт не идут', () => {
      const { causes } = one('not_advanced', IN_CART, {
        completedAt: on('2026-06-30'),
      });
      expect(Object.values(causes)).toEqual([0, 0, 0]);
    });
  });

  it('прошёл всё и получил исход: цель студента выполнена днём исхода', () => {
    const { calls, problems } = planOf({
      streams: [streamOf({ status: 'completed' })],
      students: [
        studentOf('advanced', ALL_DONE, { completedAt: on('2026-06-30') }),
      ],
    });

    expect(problems).toEqual([]);
    expect(calls[0] as unknown).toEqual(
      studentGoal({
        outcome: 'completed',
        day: '2026-06-30',
        words: 'Программа пройдена, 3 урока',
      }),
    );
    expect(calls).toHaveLength(3);
  });

  it('исход раньше конца программы: остановлено, «Поток завершён»', () => {
    const { calls } = one('not_advanced', IN_CART, {
      completedAt: on('2026-06-30'),
    });

    expect(calls[0]?.input).toMatchObject({
      closed: {
        outcome: 'stopped',
        day: '2026-06-30',
        reason: 'Поток завершён, пройдено 2 урока из 3',
      },
    });
  });

  it('день ухода — из polis: он вернее школьного', () => {
    const gone = { at: on('2026-12-06'), by: 'self' as const };
    const { calls } = planOf({
      students: [
        studentOf('abandoned', IN_CART, { stays: [{ ...STAY, gone }] }),
      ],
      participants: new Map([
        [
          STREAM,
          [
            {
              person: { personId: ANNA },
              periods: [
                {
                  periodId: STAY.periodId,
                  came: { at: STAY.from, how: 'joined' },
                  gone: {
                    at: gone.at,
                    how: 'left',
                    happened: { day: '2026-06-11', imported: true },
                  },
                },
              ],
            },
          ],
        ],
      ]) as unknown as StudyPastSource['participants'],
    });

    expect(calls[0]?.input).toMatchObject({ closed: { day: '2026-06-11' } });
  });

  it('ушёл раньше, чем учился в последний раз: конец — последний день учёбы', () => {
    const gone = { at: on('2026-06-03'), by: 'self' as const };
    const { calls, shifted } = one('abandoned', IN_CART, {
      stays: [{ ...STAY, gone }],
    });

    expect(calls[0]?.input).toMatchObject({ closed: { day: '2026-06-05' } });
    expect(shifted).toEqual([RECORD]);
  });

  it('вернулся: вторая цель «(2)», урок и проект заведены заново', () => {
    const gone = { at: on('2026-06-04'), by: 'self' as const };
    const back = {
      from: on('2026-06-07'),
      came: 'accepted' as const,
      periodId: testUuid('второй период'),
    };
    const { calls, problems, links } = one(
      'active',
      [
        ...HEADER_DONE,
        done(F1, '2026-06-02', '2026-06-08'),
        given(C1, '2026-06-08'),
      ],
      { stays: [{ ...STAY, gone }, back] },
    );

    expect(problems).toEqual([]);
    expect(calls.map(({ uc, input }) => [uc, input] as unknown)).toMatchObject([
      [
        'importGoal',
        { name: 'Айгерим — учёба', closed: { day: '2026-06-04' } },
      ],
      [
        'importGoal',
        {
          projectId: goalOf(CARD),
          lessons: [
            { outcome: 'done' },
            { to: '2026-06-04', outcome: 'cancelled' },
          ],
          closed: { outcome: 'stopped' },
        },
      ],
      ['importGoal', { name: 'Айгерим — учёба (2)', day: '2026-06-07' }],
      [
        'importGoal',
        {
          projectId: goalOf(CARD, 2),
          goalId: ids.studentGoalId(RECORD, 2),
          name: 'Сайт-визитка',
          day: '2026-06-07',
          lessons: [{ from: '2026-06-07', to: '2026-06-08', outcome: 'done' }],
          closed: { outcome: 'completed' },
        },
      ],
      ['addGoal', { projectId: goalOf(SHOP) }],
      ['startGoal', { projectId: goalOf(SHOP) }],
      ['openAppTask', { key: key(CART) }],
    ]);
    expect(links[0]?.links.goals).toHaveLength(2);
  });

  it('в текущем проекте есть пройденный урок — начатой её заводит сам importGoal', () => {
    const { calls } = one('active', [...HEADER_DONE, given(F1, '2026-06-02')]);
    expect(calls.map(({ uc }) => uc)).toEqual([
      'importGoal',
      'importGoal',
      'openAppTask',
    ]);
    expect(calls[1]?.input).not.toHaveProperty('closed');
  });

  describe('шаг добавили в пройденный урок, а студенту не выдали', () => {
    const [first, ...rest] = PROGRAM;
    const [header, ...others] = first?.lessons ?? [];
    if (!first || !header) throw new Error('программа пуста');
    const stepIds = [H1, testUuid('добавленный шаг'), H2];
    const contentSnapshot = [
      { ...first, lessons: [{ ...header, stepIds }, ...others] },
      ...rest,
    ];
    const gone = { at: on('2026-06-08'), by: 'self' as const };

    it.each([
      ['учится', studentOf('active', IN_CART)],
      ['закончил программу', studentOf('advanced', ALL_DONE)],
      ['ушёл', studentOf('abandoned', IN_CART, { stays: [{ ...STAY, gone }] })],
    ])('%s — урок и проект пройдены, как без этого шага', (_, student) => {
      const students = [student];
      const plan = planOf({
        streams: [streamOf({ contentSnapshot })],
        students,
      });

      expect(plan.problems).toEqual([]);
      expect(plan.calls[1]?.input).toMatchObject({
        name: 'Сайт-визитка',
        lessons: [{ outcome: 'done' }, { outcome: 'done' }],
        closed: { outcome: 'completed' },
      });
      expect(plan.calls).toEqual(planOf({ students }).calls);
    });
  });

  it('шаг добавили, и студент вернулся к нему: проект один, дни — по урокам', () => {
    const { calls, problems } = one('active', [
      done(H1, '2026-06-01', '2026-06-01'),
      done(F1, '2026-06-02', '2026-06-05'),
      done(H2, '2026-06-05', '2026-06-06'),
      given(C1, '2026-06-06'),
    ]);

    expect(problems).toEqual([]);
    expect(calls[1]?.input).toMatchObject({
      lessons: [
        { from: '2026-06-01', to: '2026-06-06' },
        { from: '2026-06-02', to: '2026-06-05' },
      ],
      closed: { day: '2026-06-06' },
    });
  });

  it('заявке, зачисленному и ушедшему до первого шага целей нет', () => {
    const gone = { at: on('2026-06-03'), by: 'self' as const };
    const students = [
      studentOf('requested', [], { uuid: testUuid('з1') }),
      studentOf('enrolled', [], { uuid: testUuid('з2') }),
      studentOf('abandoned', [], {
        uuid: testUuid('з3'),
        stays: [{ ...STAY, gone }],
      }),
    ];
    expect(planOf({ students })).toMatchObject({
      calls: [],
      links: [],
      problems: [],
      idle: [testUuid('з3')],
    });
  });
});

describe('StudyPast — порядок и имена', () => {
  const later = testUuid('второй');
  const twins = [
    studentOf('active', IN_CART, { uuid: later, enrolledAt: on('2026-05-26') }),
    studentOf('active', IN_CART),
  ];
  const names = (calls: ReturnType<typeof planOf>['calls']) =>
    calls.flatMap((call) =>
      call.uc === 'importGoal' && call.input.goalId === undefined
        ? [call.input.name]
        : [],
    );

  it('тёзки — номер по дню зачисления; уроки — после всех целей', () => {
    const { calls, problems } = planOf({ students: twins });
    expect(problems).toEqual([]);
    expect(names(calls)).toEqual(['Айгерим — учёба', 'Айгерим — учёба (2)']);
    expect(calls[0]?.input).toMatchObject({ projectId: STUDENT_GOAL });
    expect(calls.map(({ uc }) => uc).slice(-2)).toEqual([
      'openAppTask',
      'openAppTask',
    ]);
  });

  it('имя уже есть в полисе, пусть и другим регистром, — следующий номер', () => {
    const taken = new Map([[ids.polisId, ['айгерим —  УЧЁБА']]]);
    expect(names(planOf({ taken }).calls)).toEqual(['Айгерим — учёба (2)']);
  });

  it('имени нет — «Без имени», и в счёт это попадает', () => {
    const plan = planOf({ students: twins, names: new Map() });
    expect(names(plan.calls)).toEqual([
      'Без имени — учёба',
      'Без имени — учёба (2)',
    ]);
    expect(plan.nameless).toHaveLength(2);
  });

  it('завершённые потоки — раньше идущих', () => {
    const other = testUuid('поток 2');
    const { calls } = planOf({
      streams: [streamOf(), streamOf({ uuid: other, status: 'completed' })],
      students: [
        studentOf('active', IN_CART),
        studentOf('advanced', ALL_DONE, {
          uuid: later,
          streamId: other,
          completedAt: on('2026-06-30'),
        }),
      ],
    });
    const polises = calls.map((call) =>
      'polisId' in call.input ? call.input.polisId : undefined,
    );
    expect(polises.at(0)).not.toBe(ids.polisId);
    expect(polises.at(-1)).toBe(ids.polisId);
  });
});

describe('StudyPast — счёт', () => {
  it('записи, проекты по исходам и уроки — отдельно завершённые и идущие', () => {
    const { numbers } = planOf();
    expect(numbers.running).toEqual({
      records: 1,
      studentGoals: 1,
      projects: 2,
      completed: 1,
      left: 0,
      ended: 0,
      open: 1,
      begun: 3,
      done: 2,
    });
    expect(numbers.finished.records).toBe(0);
  });
});

describe('StudyPast — что остановит запись', () => {
  const stranger = testUuid('чужой');
  const cases: [string, Partial<StudyPastSource>, string][] = [
    [
      'действие начато и не кончено',
      {
        students: [
          studentOf('active', IN_CART, {
            begun: {
              action: 'drop',
              at: on('2026-06-06'),
              calledAt: on('2026-06-06'),
            },
          }),
        ],
      },
      `${RECORD}: действие начато и не кончено`,
    ],
    [
      'цели уже записаны',
      {
        students: [
          studentOf('active', IN_CART, {
            goals: [{ goalId: STUDENT_GOAL, projects: [] }],
          }),
        ],
      },
      `${RECORD}: ссылки на учёбу уже есть`,
    ],
    [
      'шага нет в программе',
      { students: [studentOf('active', [given(stranger, '2026-06-05')])] },
      `${RECORD}: шага нет в программе — ${stranger}`,
    ],
    [
      'шаг не закончен, а следующий выдан',
      {
        students: [
          studentOf('active', [
            given(H1, '2026-06-01'),
            given(H2, '2026-06-02'),
          ]),
        ],
      },
      `${RECORD}: шаг не закончен, а следующий выдан — ${H1}`,
    ],
    [
      'у пройденного шага нет дня',
      {
        students: [
          studentOf('active', [
            { stepId: H1, status: 'completed', issuedAt: on('2026-06-01') },
            given(H2, '2026-06-02'),
          ]),
        ],
      },
      `${RECORD}: у пройденного шага нет дня — ${H1}`,
    ],
    [
      'урок кончился раньше, чем начался',
      {
        students: [
          studentOf('active', [
            done(H1, '2026-06-04', '2026-06-03'),
            done(H2, '2026-06-04', '2026-06-03'),
            given(F1, '2026-06-03'),
          ]),
        ],
      },
      `${goalOf(CARD)}: урок ${key(HEADER)} кончился раньше, чем начался`,
    ],
    [
      'день ещё не наступил',
      { today: '2026-06-04' },
      `${goalOf(CARD)}: день ещё не наступил — 2026-06-05`,
    ],
    [
      'поток завершён, а студент учится',
      { streams: [streamOf({ status: 'completed' })] },
      `${RECORD}: поток не идёт, а учёба открыта`,
    ],
  ];

  for (const [name, extra, problem] of cases) {
    it(name, () => {
      expect(planOf(extra).problems).toContain(problem);
    });
  }

  it('две записи с одним id — повтор id и ключа', () => {
    const { problems } = planOf({
      students: [studentOf('active', IN_CART), studentOf('active', IN_CART)],
    });
    expect(problems).toContain(`${STUDENT_GOAL}: id повторён`);
    expect(problems).toContain(`${key(CART)}: ключ урока повторён`);
  });
});
