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
const summaryOf = (students: StudentAr[], yesterdaySent = true) =>
  new StudyDayDqs(stream, students).summary(evening(), yesterdaySent);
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
    ]).summary(evening(), true);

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

describe('StudyDayDqs — вчерашний остаток', () => {
  const late = did(2, TEN - DAY + MINUTE);
  const yesterdayOf = (steps: StudentState['steps'], sent: boolean) =>
    summaryOf([student({ steps })], sent).students[0];

  it('сводка вчера была: шаги после 22:00 — «ещё», если о дне уже говорили', () => {
    expect(yesterdayOf([did(1, NOON - DAY), late], true)).toEqual({
      studentId: record(1),
      userId: user(1),
      yesterday: { part: 'more', steps: 1, minutes: 0 },
    });
  });

  it('вчера до 22:00 не занимался — остаток без «ещё»', () => {
    expect(yesterdayOf([late], true)?.yesterday).toEqual({
      part: 'late',
      steps: 1,
      minutes: 0,
    });
  });

  it('сводки вчера не было — весь вчерашний день', () => {
    expect(yesterdayOf([did(1, NOON - DAY), late], false)?.yesterday).toEqual({
      part: 'whole',
      steps: 2,
      minutes: 0,
    });
  });

  it('вчера до 22:00 только занимался, шагов не было — остаток без «ещё»', () => {
    // Занятие с 21:05, первое действие в 22:05: писать о шагах было нечего
    const session = closedSession(
      TEN - DAY - 55 * MINUTE,
      TEN - DAY + 5 * MINUTE,
      'self',
    );
    const row = summaryOf([
      student({ steps: [late], studySessions: [session] }),
    ]).students[0];

    expect(row?.yesterday).toMatchObject({ part: 'late', steps: 1 });
  });

  it('вчера закончил до 22:00 — о вчерашнем уже сказано', () => {
    expect(yesterdayOf([did(1, NOON - DAY)], true)).toBeUndefined();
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
  it('название, ментор и число учащихся; больше шагов — выше, вчерашний остаток — последним', () => {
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
    });
    expect(summary.students.map((it) => it.userId)).toEqual([
      user(3),
      user(2),
      user(1),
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
    expect(summaryOf([student({})])).toMatchObject({ total: 1, students: [] });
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
