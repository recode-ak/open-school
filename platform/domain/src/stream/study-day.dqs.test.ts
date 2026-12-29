import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { expectOk, testUuid } from 'dmg-core/testing';
import { SchoolDay } from './school-day';
import { StreamAr } from './stream/stream.ar';
import { MENTOR, stored as storedStream } from './stream/stream.fixture';
import { StudentAr } from './student/student.ar';
import {
  closedSession,
  completed,
  issued,
  MINUTE,
  openSession,
  stored,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { StudyEvening } from './study-day/study-evening';
import { StudyDayDqs } from './study-day.dqs';

// Счёт дня потока. Программа: проект «Основы» — уроки «Массивы» (шаги 1, 2) и
// «Объекты» (3, 4); проект «Игра» — урок «Поле» (5, 6). Вечер — 29 декабря
// 2026, 22:00 по школе (Asia/Oral, UTC+5) = 17:00 UTC.

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const TEN = Date.UTC(2026, 11, 29, 17);
const START = TEN - 22 * HOUR;
const NOON = TEN - 10 * HOUR;

const step = (n: number) => testUuid(n);
const lesson = (n: number, lessonTitle: string, ...steps: number[]) => ({
  lessonId: testUuid(100 + n),
  lessonTitle,
  stepIds: steps.map(step),
});
const PROGRAM = [
  {
    projectId: testUuid(201),
    projectTitle: 'Основы',
    lessons: [lesson(1, 'Массивы', 1, 2), lesson(2, 'Объекты', 3, 4)],
  },
  {
    projectId: testUuid(202),
    projectTitle: 'Игра',
    lessons: [lesson(3, 'Поле', 5, 6)],
  },
];

const stream = StreamAr.restore(
  storedStream('active', { title: 'Основы JS', contentSnapshot: PROGRAM }),
);
/** Шаг `n`, сделанный в момент `at`. */
const did = (n: number, at: number) => completed(step(n), at - MINUTE, at);
/** Шаг, зачтённый обновлением программы. */
const synced = (n: number, at: number) => ({
  ...did(n, at),
  completionSource: 'content_sync' as const,
});
const user = (n: number) => testUuid(300 + n);
const record = (n: number) => testUuid(400 + n);
const student = (
  extra: Partial<StudentState>,
  { n = 1, status = 'active' as StudentState['status'] } = {},
) =>
  StudentAr.restore(
    stored(status, { uuid: record(n), userId: user(n), ...extra }),
  );

const evening = () => {
  const found = StudyEvening.at(TEN, new SchoolDay(LocalZone.of('Asia/Oral')));
  if (found === undefined) throw new Error('22:00 — вечер сводок');
  return found;
};
const summaryOf = (students: StudentAr[]) =>
  new StudyDayDqs(stream, students).summary(evening());
/** Сегодняшняя работа единственного студента потока. */
const workOf = (extra: Partial<StudentState>) =>
  summaryOf([student(extra)]).students[0]?.work;

describe('StudyDayDqs — что студент сделал сегодня', () => {
  it('шаги, минуты, законченный и начатый урок', () => {
    expect(
      workOf({
        steps: [
          did(1, NOON - DAY),
          did(2, NOON),
          did(3, NOON + 5 * MINUTE),
          issued(step(4), NOON + 5 * MINUTE),
        ],
        studySessions: [closedSession(NOON - HOUR, NOON + 40 * MINUTE, 'self')],
      }),
    ).toEqual({
      steps: 2,
      minutes: 100,
      lessons: { finished: ['Массивы'], started: ['Объекты'] },
      projects: { finished: [], started: [] },
      lesson: 'Объекты',
    });
  });

  it('шаг 21:59 — сегодня, ровно 22:00 — уже нет', () => {
    const work = workOf({ steps: [did(1, TEN - MINUTE), did(2, TEN)] });

    expect(work).toMatchObject({
      steps: 1,
      lessons: { finished: [], started: ['Массивы'] },
    });
  });

  it('последний урок проекта кончает проект; следующий проект начат', () => {
    expect(
      workOf({
        steps: [
          did(1, NOON - DAY),
          did(2, NOON - DAY),
          did(3, NOON - DAY),
          did(4, NOON),
          did(5, NOON + MINUTE),
        ],
      }),
    ).toMatchObject({
      lessons: { finished: ['Объекты'], started: ['Поле'] },
      projects: { finished: ['Основы'], started: ['Игра'] },
    });
  });

  it('урок начат и закончен в один день — только закончен', () => {
    expect(
      workOf({ steps: [did(1, NOON), did(2, NOON + MINUTE)] })?.lessons,
    ).toEqual({ finished: ['Массивы'], started: [] });
  });

  it('середина урока: ни закончен, ни начат — остаётся урок последнего шага', () => {
    const long = StreamAr.restore(
      storedStream('active', {
        contentSnapshot: [
          {
            projectId: testUuid(203),
            projectTitle: 'Основы',
            lessons: [lesson(4, 'Функции', 1, 2, 3)],
          },
        ],
      }),
    );
    const { students } = new StudyDayDqs(long, [
      student({ steps: [did(1, NOON - DAY), did(2, NOON)] }),
    ]).summary(evening());

    expect(students[0]?.work).toMatchObject({
      steps: 1,
      lessons: { finished: [], started: [] },
      lesson: 'Функции',
    });
  });

  it('зачтённое обновлением программы — не работа: один такой шаг дня занятий не даёт', () => {
    expect(workOf({ steps: [synced(1, NOON)] })).toBeUndefined();
  });

  it('зачтённый шаг не мешает своему закончить урок', () => {
    expect(
      workOf({ steps: [synced(1, NOON - DAY), did(2, NOON)] }),
    ).toMatchObject({ steps: 1, lessons: { finished: ['Массивы'] } });
  });

  it('без шагов: занятие от 10 минут — день занятий с открытым уроком, короче — нет', () => {
    const open = issued(step(1), NOON - DAY);
    const sat = (minutes: number) =>
      workOf({
        steps: [open],
        studySessions: [closedSession(NOON, NOON + minutes * MINUTE, 'self')],
      });

    expect(sat(9)).toBeUndefined();
    expect(sat(10)).toEqual({
      steps: 0,
      minutes: 10,
      lessons: { finished: [], started: [] },
      projects: { finished: [], started: [] },
      lesson: 'Массивы',
    });
  });

  it('идущее через 22:00 занятие считается до 22:00', () => {
    const live = openSession(TEN - 30 * MINUTE, {
      lastActionAt: TEN + 20 * MINUTE,
    });

    expect(workOf({ studySessions: [live] })?.minutes).toBe(30);
  });

  it('открытый урок — на 22:00: шаг, доделанный позже, его не меняет', () => {
    const work = workOf({
      steps: [
        completed(step(2), NOON, TEN + MINUTE),
        issued(step(3), TEN + MINUTE),
      ],
      studySessions: [openSession(NOON, { lastActionAt: TEN + MINUTE })],
    });

    expect(work).toMatchObject({ steps: 0, lesson: 'Массивы' });
  });
});

describe('StudyDayDqs — вчера', () => {
  const rowOf = (steps: StudentState['steps']) =>
    summaryOf([student({ steps })]).students[0];

  it('шаги всего вчерашнего дня, и до 22:00, и после', () => {
    const steps = [did(1, NOON - DAY), did(2, TEN - DAY + MINUTE)];

    expect(rowOf([...steps, did(3, NOON)])?.yesterday).toBe(2);
  });

  it('вчера шагов не было — поля нет', () => {
    expect(rowOf([did(1, NOON - 2 * DAY), did(2, NOON)])).not.toHaveProperty(
      'yesterday',
    );
  });

  it('сегодня не занимался — сводки ему нет, даже если занимался вчера ночью', () => {
    expect(rowOf([did(1, TEN - DAY + MINUTE)])).toBeUndefined();
  });
});

describe('StudyDayDqs — своё среднее', () => {
  /** Шаги прошлых дней: сколько шагов — столько дней назад. */
  const past = (...counts: number[]) =>
    counts.flatMap((count, i) =>
      Array.from({ length: count }, (_, k) =>
        did(20 + i * 10 + k, NOON - (i + 1) * DAY + k * MINUTE),
      ),
    );
  const averageOf = (steps: StudentState['steps'], sessions = {}) =>
    summaryOf([student({ steps: [...steps, did(1, NOON)], ...sessions })])
      .students[0]?.average;

  it('по дням занятий, а не по всем дням; сегодняшний день не в счёте', () => {
    expect(averageOf(past(3, 0, 0, 5, 6))).toBe(5);
  });

  it('дней занятий меньше трёх — среднего нет', () => {
    expect(averageOf(past(3, 5))).toBeUndefined();
  });

  it('берутся последние 28 дней: день раньше них не считается', () => {
    const old = did(9, NOON - 29 * DAY);

    expect(averageOf([...past(4, 4), old])).toBeUndefined();
    expect(averageOf([...past(4, 4), did(9, NOON - 28 * DAY)])).toBe(3);
  });

  it('день занятия без шагов — тоже день занятий', () => {
    const sat = closedSession(
      NOON - 9 * DAY,
      NOON - 9 * DAY + 30 * MINUTE,
      'self',
    );

    expect(averageOf(past(6, 6), { studySessions: [sat] })).toBe(4);
  });

  it('сегодня без шагов — среднего нет: рядом с нулём оно звучит упрёком', () => {
    const { students } = summaryOf([
      student({
        steps: past(4, 4, 4),
        studySessions: [closedSession(NOON, NOON + 40 * MINUTE, 'self')],
      }),
    ]);

    expect(students[0]?.work?.minutes).toBe(40);
    expect(students[0]?.average).toBeUndefined();
  });
});

describe('StudyDayDqs — поток', () => {
  it('название, ментор и число учащихся; больше шагов — выше', () => {
    const summary = summaryOf([
      student({ steps: [did(2, TEN - DAY)] }, { n: 1 }),
      student({ steps: [did(1, NOON)] }, { n: 2 }),
      student({ steps: [did(1, NOON), did(2, NOON)] }, { n: 3 }),
      student({}, { n: 4 }),
    ]);

    expect(summary).toMatchObject({
      streamTitle: 'Основы JS',
      mentorId: MENTOR,
      total: 4,
      studiedYesterday: 1,
    });
    expect(summary.students.map((it) => it.userId)).toEqual([user(3), user(2)]);
    expect(summary.studied.map((it) => it.userId)).toEqual([user(3), user(2)]);
  });

  it('ментору о занимавшемся: сделанное, место в программе и законченное за день — числом', () => {
    const { studied } = summaryOf([
      student({
        steps: [
          did(1, NOON - DAY),
          did(2, NOON),
          did(3, NOON),
          did(4, NOON + MINUTE),
          issued(step(5), NOON + MINUTE),
        ],
      }),
    ]);

    expect(studied).toEqual([
      {
        studentId: record(1),
        userId: user(1),
        steps: 3,
        minutes: 0,
        finishedLessons: 2,
        finishedProjects: [1],
        place: {
          status: 'lesson',
          project: 2,
          projects: 2,
          lesson: 1,
          lessons: 1,
          lessonTitle: 'Поле',
        },
      },
    ]);
  });

  it('ушедший — ни в сводке, ни в числе учащихся, даже если сегодня занимался', () => {
    const left = student(
      { steps: [did(1, NOON)], completedAt: NOON },
      { status: 'abandoned' },
    );

    expect(summaryOf([left, student({}, { n: 2 })])).toMatchObject({
      total: 1,
      students: [],
    });
  });

  it('закончивший программу сегодня — в сводке и в числе; закончивший раньше — нет', () => {
    const today = student(
      { steps: [did(6, NOON)], completedAt: NOON },
      { n: 1, status: 'advanced' },
    );
    const before = student(
      { steps: [did(6, NOON - 5 * DAY)], completedAt: NOON - 5 * DAY },
      { n: 2, status: 'advanced' },
    );

    const summary = summaryOf([today, before]);

    expect(summary.total).toBe(1);
    expect(summary.students.map((it) => it.userId)).toEqual([user(1)]);
  });

  it('неподтверждённый polis студент в число учащихся не входит', () => {
    const begun = expectOk(
      StudentAr.createBegun(
        {
          uuid: record(1),
          streamId: stream.uuid,
          userId: user(1),
          firstStepId: step(1),
          moduleId: testUuid(501),
        },
        testUuid(500),
        NOON,
      ),
    );

    expect(summaryOf([begun, student({}, { n: 2 })]).total).toBe(1);
  });

  it('заявка в поток — не студент', () => {
    expect(summaryOf([student({}, { status: 'requested' })]).total).toBe(0);
  });

  it('никто не занимался — пустой список', () => {
    expect(summaryOf([student({})])).toMatchObject({
      total: 1,
      students: [],
      studied: [],
    });
  });
});

describe('StudyDayDqs — кто не занимался', () => {
  const absentOf = (...students: StudentAr[]) => summaryOf(students).absent;

  it('место и день последнего шага; недавние — выше, без единого шага — последними', () => {
    const absent = absentOf(
      student({ steps: [issued(step(1), NOON - DAY)] }, { n: 1 }),
      student({ steps: [did(1, NOON - 3 * DAY)] }, { n: 2 }),
      student({ steps: [did(1, NOON - DAY)] }, { n: 3 }),
    );

    expect(absent).toMatchObject([
      {
        studentId: record(3),
        userId: user(3),
        place: { project: 1, lesson: 1 },
        lastStep: { day: '2026-12-28', isYesterday: true },
      },
      {
        userId: user(2),
        lastStep: { day: '2026-12-26', isYesterday: false },
      },
      { userId: user(1) },
    ]);
    expect(absent[2]).not.toHaveProperty('lastStep');
  });

  it('шаг вчера после 22:00 — последний шаг вчера', () => {
    expect(
      absentOf(student({ steps: [did(1, TEN - DAY + MINUTE)] })),
    ).toMatchObject([{ lastStep: { day: '2026-12-28', isYesterday: true } }]);
  });

  it('зачтённое обновлением программы — не последний шаг', () => {
    const [row] = absentOf(
      student({ steps: [did(1, NOON - 5 * DAY), synced(2, NOON - DAY)] }),
    );

    expect(row?.lastStep?.day).toBe('2026-12-24');
  });

  it('занимавшегося, закончившего раньше и ушедшего в списке нет', () => {
    const old = { completedAt: NOON - 5 * DAY };

    expect(
      absentOf(
        student({ steps: [did(1, NOON)] }, { n: 1 }),
        student(old, { n: 2, status: 'advanced' }),
        student(old, { n: 3, status: 'abandoned' }),
      ),
    ).toEqual([]);
  });

  it('после 22:00 — ещё не сегодня: место на вечер сводки', () => {
    expect(
      absentOf(student({ steps: [did(1, NOON - DAY), did(2, TEN)] })),
    ).toMatchObject([{ place: { project: 1, lesson: 1 } }]);
  });
});

describe('StudyDayDqs — кому сегодня заниматься не нужно', () => {
  const PAUSE = { takenAt: NOON - DAY, until: TEN + 5 * DAY, extensions: 0 };
  const ALL = [1, 2, 3, 4, 5, 6];
  const head = (...students: StudentAr[]) => {
    const { total, studied, absent, studiedYesterday } = summaryOf(students);
    return {
      total,
      studiedYesterday,
      studied: studied.map((it) => it.userId),
      absent: absent.map((it) => it.userId),
    };
  };

  it('на паузе и не занимался — ни в списке, ни в числе; вчера кончилась — в обоих', () => {
    const ended = { ...PAUSE, until: START };

    expect(
      head(
        student({ pauses: [PAUSE], steps: [did(1, TEN - DAY - HOUR)] }),
        student({ pauses: [ended] }, { n: 2 }),
      ),
    ).toEqual({
      total: 1,
      studiedYesterday: 0,
      studied: [],
      absent: [user(2)],
    });
  });

  it('на паузе, но занимался — среди занимавшихся и в числе', () => {
    const work = { pauses: [PAUSE], steps: [did(1, NOON)] };

    expect(head(student(work))).toMatchObject({ total: 1, studied: [user(1)] });
  });

  it('программа пройдена, ждёт итога — ни в списке, ни в числе', () => {
    const steps = ALL.map((n) => did(n, NOON - DAY));

    expect(head(student({ steps }), student({}, { n: 2 }))).toEqual({
      total: 1,
      studiedYesterday: 0,
      studied: [],
      absent: [user(2)],
    });
  });

  it('программа пройдена сегодня — среди занимавшихся с этим местом', () => {
    const steps = ALL.map((n) => did(n, NOON));
    const { total, studied } = summaryOf([student({ steps })]);

    expect(total).toBe(1);
    expect(studied).toMatchObject([{ place: { status: 'programDone' } }]);
  });

  it('вчера — из тех же людей, что и сегодняшнее число', () => {
    const yesterday = { steps: [did(1, NOON - DAY)] };
    const advanced = { ...yesterday, completedAt: NOON - DAY };

    expect(
      head(
        student(yesterday, { n: 1 }),
        student({ ...yesterday, pauses: [PAUSE] }, { n: 2 }),
        student(advanced, { n: 3, status: 'advanced' }),
        student({ steps: [did(1, NOON - DAY), did(2, NOON)] }, { n: 4 }),
      ),
    ).toMatchObject({ total: 2, studiedYesterday: 2 });
  });
});

describe('StudyDayDqs.workIn', () => {
  it('работа за любой отрезок: [from, to)', () => {
    const dqs = new StudyDayDqs(stream, [
      student({ steps: [did(1, START), did(2, START + DAY)] }),
    ]);

    expect(dqs.workIn({ from: START, to: START + DAY })).toMatchObject([
      { studentId: record(1), userId: user(1), work: { steps: 1 } },
    ]);
  });
});
