import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { testUuid } from 'dmg-core/testing';
import { SchoolDay } from './school-day';
import { StreamAr } from './stream/stream.ar';
import { MENTOR, stored as storedStream } from './stream/stream.fixture';
import { StudentAr } from './student/student.ar';
import {
  closedSession,
  completed,
  issued,
  MINUTE,
  stored,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { StudyWeek } from './study-day/study-week';
import { StudyWeekDqs } from './study-week.dqs';

// Счёт недели потока: 21–27 декабря 2026, говорим в понедельник 28-го в 9:00 по
// школе (Asia/Oral, UTC+5). Что такое учебный день и место, держат тесты
// `StudyDayDqs` и `StudentPlaceDqs`. Программа: «Основы» — уроки «Массивы»
// (шаги 1–10) и «Объекты» (11–20); «Игра» — урок «Поле» (21–40).

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NINE = Date.UTC(2026, 11, 28, 4);
const END = NINE - 9 * HOUR;
const START = END - 7 * DAY;
/** Полдень дня недели: 1 — понедельник, 0 и меньше — прошлая неделя. */
const noon = (day: number) => START + (day - 1) * DAY + 12 * HOUR;

const step = (n: number) => testUuid(n);
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const lesson = (n: number, lessonTitle: string, from: number, to: number) => ({
  lessonId: testUuid(500 + n),
  lessonTitle,
  stepIds: range(from, to).map(step),
});
const PROGRAM = [
  {
    projectId: testUuid(601),
    projectTitle: 'Основы',
    lessons: [lesson(1, 'Массивы', 1, 10), lesson(2, 'Объекты', 11, 20)],
  },
  {
    projectId: testUuid(602),
    projectTitle: 'Игра',
    lessons: [lesson(3, 'Поле', 21, 40)],
  },
];
const stream = StreamAr.restore(
  storedStream('active', { title: 'Основы JS', contentSnapshot: PROGRAM }),
);

/** Шаги с `from` по `to`, сделанные в день недели `day`. */
const did = (from: number, to: number, day: number) =>
  range(from, to).map((n) => {
    const at = noon(day) + n * MINUTE;
    return completed(step(n), at - MINUTE, at);
  });
const who = (n: number) => ({
  studentId: testUuid(400 + n),
  userId: testUuid(300 + n),
});
/** Студент `n`: в потоке давно, если не сказано иное. */
const student = (
  n: number,
  extra: Partial<StudentState>,
  status: StudentState['status'] = 'active',
) =>
  StudentAr.restore(
    stored(status, {
      uuid: who(n).studentId,
      userId: who(n).userId,
      activeSince: START - 30 * DAY,
      ...extra,
    }),
  );
const pause = (from: number, until: number) => ({
  takenAt: from,
  until,
  extensions: 0,
});
/** Обычная неделя: `steps` шагов поровну в понедельник и вторник. */
const usual = (n: number, steps: number, extra: Partial<StudentState> = {}) =>
  student(n, {
    steps: [...did(1, steps / 2, 1), ...did(steps / 2 + 1, steps, 2)],
    ...extra,
  });

const week = () => {
  const found = StudyWeek.at(NINE, new SchoolDay(LocalZone.of('Asia/Oral')));
  if (found === undefined) throw new Error('9:00 понедельника — пора');
  return found;
};
const summaryOf = (...students: StudentAr[]) =>
  new StudyWeekDqs(stream, students).summary(week(), NINE);
/** Кто в каком разделе — номерами студентов. */
const sections = (...students: StudentAr[]) => {
  const { absent, weak, others, paused, total } = summaryOf(...students);
  const numbers = (rows: readonly { userId: string }[]) =>
    rows.map(({ userId }) => range(1, 9).find((n) => who(n).userId === userId));
  return {
    absent: numbers(absent),
    weak: numbers(weak),
    others: numbers(others),
    paused: numbers(paused),
    total,
  };
};

describe('StudyWeekDqs — студенту', () => {
  it('шаги, минуты и учебные дни недели; законченное; место на её конец', () => {
    const { students, ...about } = summaryOf(
      student(1, {
        steps: [
          ...did(1, 9, -1),
          ...did(10, 12, 1),
          ...did(13, 20, 4),
          issued(step(21), noon(4) + HOUR),
        ],
        studySessions: [
          closedSession(noon(1), noon(1) + 30 * MINUTE, 'self'),
          closedSession(noon(6), noon(6) + 10 * MINUTE, 'self'),
          closedSession(noon(7), noon(7) + 9 * MINUTE, 'self'),
        ],
      }),
    );

    expect(about).toMatchObject({
      streamTitle: 'Основы JS',
      mentorId: MENTOR,
      projects: 2,
    });
    expect(students).toEqual([
      {
        ...who(1),
        steps: 11,
        minutes: 49,
        days: 3,
        stepsBefore: 9,
        finishedLessons: 2,
        finishedProjects: [{ number: 1, title: 'Основы' }],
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

  it('воскресенье 23:59 — ещё эта неделя, понедельник 0:00 — уже следующая', () => {
    const at = (moment: number) => completed(step(1), START, moment);

    expect(
      summaryOf(student(1, { steps: [at(END - 1)] })).students,
    ).toHaveLength(1);
    expect(summaryOf(student(1, { steps: [at(END)] })).students).toEqual([]);
  });

  it('не учился — сводки студенту нет', () => {
    expect(summaryOf(student(1, { steps: did(1, 3, 0) })).students).toEqual([]);
  });

  it('пришёл на этой неделе — «неделей раньше» нет', () => {
    const [row] = summaryOf(
      student(1, { activeSince: START + 1, steps: did(1, 3, 2) }),
    ).students;

    expect(row).not.toHaveProperty('stepsBefore');
  });
});

describe('StudyWeekDqs — слабо', () => {
  it('учился один день — слабо, сколько бы шагов ни сделал', () => {
    expect(
      sections(usual(1, 10), student(2, { steps: did(1, 20, 3) })),
    ).toMatchObject({ weak: [2], others: [1] });
  });

  it('шагов меньше половины медианы — слабо, ровно половина — нет', () => {
    // Медиана 20, 20, 10, 8 — 15: половина — 7,5
    expect(
      sections(usual(1, 20), usual(2, 20), usual(3, 10), usual(4, 8)),
    ).toMatchObject({ weak: [], others: [1, 2, 3, 4] });
    // 20, 20, 10 — медиана 20
    expect(sections(usual(1, 20), usual(2, 20), usual(3, 10))).toMatchObject({
      weak: [],
      others: [1, 2, 3],
    });
    expect(sections(usual(1, 20), usual(2, 20), usual(3, 8))).toMatchObject({
      weak: [3],
      others: [1, 2],
    });
  });

  it('неделя неполная: пришёл в середине, была пауза, программа пройдена — не слабо', () => {
    const steps = did(1, 1, 3);

    expect(
      sections(
        usual(1, 20),
        student(2, { steps, activeSince: START + 1 }),
        student(3, { steps, pauses: [pause(START - DAY, START + DAY)] }),
        student(4, { steps: [...did(1, 39, 0), ...did(40, 40, 1)] }),
      ),
    ).toMatchObject({ weak: [], others: [1, 2, 3, 4] });
  });

  it('исход уже поставлен — не слабо: судить поздно', () => {
    const steps = did(1, 1, 1);

    expect(
      sections(
        usual(1, 20),
        student(2, { steps, completedAt: noon(3) }, 'not_advanced'),
      ),
    ).toMatchObject({ weak: [], others: [1, 2], total: 2 });
  });

  it('пришёл до начала недели — неделя полная', () => {
    expect(
      sections(student(1, { steps: did(1, 1, 3), activeSince: START })),
    ).toMatchObject({ weak: [1] });
  });

  it('учился и ушёл на паузу — среди учившихся, но не слабо и не «на паузе»', () => {
    const left = student(2, {
      steps: did(1, 1, 1),
      pauses: [pause(noon(2), END + 5 * DAY)],
    });

    expect(sections(usual(1, 20), left)).toEqual({
      absent: [],
      weak: [],
      others: [1, 2],
      paused: [],
      total: 2,
    });
  });
});

describe('StudyWeekDqs — не учились и на паузе', () => {
  it('место и день последнего шага; давнее — выше, без шагов — первым', () => {
    const { absent, total } = summaryOf(
      student(1, { steps: did(1, 3, 0) }),
      student(2, { steps: did(1, 11, -5) }),
      student(3, {}),
    );

    expect(total).toBe(3);
    expect(absent).toEqual([
      { ...who(3) },
      {
        ...who(2),
        lastStepDay: '2026-12-15',
        place: expect.objectContaining({ project: 1, lesson: 2 }),
      },
      {
        ...who(1),
        lastStepDay: '2026-12-20',
        place: expect.objectContaining({ project: 1, lesson: 1 }),
      },
    ]);
  });

  it('на паузе в конце недели — отдельно и не в счёте; пауза «по воскресенье» — тоже', () => {
    const until = (n: number, end: number, ended?: number) =>
      student(n, {
        pauses: [
          {
            ...pause(START - DAY, end),
            ...(ended !== undefined && { ended: { at: ended, by: 'term' } }),
          },
        ],
      });

    expect(
      sections(
        until(1, END + DAY),
        until(2, END),
        // Обход уже закрыл её сроком: в 9:00 понедельника он идёт рядом
        until(3, END, END),
        until(4, END - 2 * DAY),
      ),
    ).toEqual({
      absent: [4],
      weak: [],
      others: [],
      paused: [1, 2, 3],
      total: 1,
    });
  });

  it('пауза взята уже в понедельник: идёт в момент отправки — «на паузе» и не слабо; кончилась — нет', () => {
    const early = pause(NINE - HOUR, NINE + 5 * DAY);
    const over = { ...early, ended: { at: NINE - 1, by: 'study' as const } };
    const weak = { steps: did(1, 1, 1) };

    expect(
      sections(
        usual(1, 20),
        student(2, { pauses: [early] }),
        student(3, { pauses: [over] }),
        student(4, { ...weak, pauses: [early] }),
        student(5, { ...weak, pauses: [over] }),
      ),
    ).toEqual({
      absent: [3],
      weak: [5],
      others: [1, 4],
      paused: [2],
      total: 4,
    });
  });

  it('программа пройдена, исход поставлен, ушёл, начал после конца недели — нигде', () => {
    const done = did(1, 40, 0);

    expect(
      sections(
        student(1, { steps: done }),
        student(2, { steps: did(1, 3, 0), completedAt: END }, 'not_advanced'),
        student(3, { steps: did(1, 3, 2), completedAt: END }, 'abandoned'),
        student(4, { activeSince: END }),
      ),
    ).toEqual({ absent: [], weak: [], others: [], paused: [], total: 0 });
  });

  it('не учился, а полных дней для учёбы было меньше двух — нигде; два — в списке', () => {
    const since = (n: number, activeSince: number) =>
      student(n, { activeSince });
    const back = (n: number, until: number) =>
      student(n, { pauses: [pause(START - DAY, until)] });

    expect(
      sections(
        // Вторник, полдень: пять полных дней
        since(1, noon(2)),
        // Пятница, полдень: суббота и воскресенье
        since(2, noon(5)),
        since(3, noon(6)),
        since(4, END - HOUR),
        back(5, noon(5)),
        back(6, noon(6)),
      ),
    ).toEqual({
      absent: [1, 2, 5],
      weak: [],
      others: [],
      paused: [],
      total: 3,
    });
  });
});

describe('StudyWeekDqs — неделей раньше', () => {
  it('сколько из тех же людей учились; ушедший и на паузе не в счёте', () => {
    const before = did(1, 3, 0);

    expect(
      summaryOf(
        student(1, { steps: before }),
        student(2, { steps: [...before, ...did(4, 6, 1)] }),
        student(3, { steps: did(1, 3, 1) }),
        student(4, { steps: before, pauses: [pause(START, END + DAY)] }),
      ),
    ).toMatchObject({ total: 3, studiedBefore: 2 });
  });

  it('в потоке ещё никого не было — не сравниваем; все молчали — ноль', () => {
    const came = student(1, { activeSince: START, steps: did(1, 3, 1) });

    expect(summaryOf(came)).not.toHaveProperty('studiedBefore');
    expect(summaryOf(usual(1, 4))).toMatchObject({ studiedBefore: 0 });
  });

  it('прошлая неделя — только целиком в потоке и не вся на паузе; иначе ни у него, ни в шапке', () => {
    const before = START - 7 * DAY;
    const seen = (extra: Partial<StudentState>) => {
      const { studiedBefore, others } = summaryOf(usual(1, 4, extra));
      return [others[0]?.stepsBefore, studiedBefore];
    };

    expect(seen({ activeSince: before })).toEqual([0, 0]);
    expect(seen({ activeSince: before + 1 })).toEqual([undefined, undefined]);
    expect(seen({ pauses: [pause(before - DAY, START)] })).toEqual([
      undefined,
      undefined,
    ]);
    expect(seen({ pauses: [pause(before - DAY, START - 1)] })).toEqual([0, 0]);
  });
});

describe('StudyWeekDqs — конец урока ждёт polis', () => {
  it('сделан на неделе — ждёт, после неё — нет', () => {
    const begun = (at: number) =>
      new StudyWeekDqs(stream, [
        student(1, {
          begun: { action: 'completeStep', at, calledAt: at, stepId: step(1) },
        }),
      ]).awaitsStep(week());

    expect(begun(END - 1)).toBe(true);
    expect(begun(END)).toBe(false);
  });
});
