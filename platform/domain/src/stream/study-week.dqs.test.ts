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
  stored,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import type { InactivityFacts } from './student/student.types';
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
const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const LEARNING: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
};
/** Паузу `taken` кончило занятие в `at`, через час студент вернул её «как было». */
const resumed = (
  taken: ReturnType<typeof pause>,
  at: number,
  extra: Partial<StudentState> = {},
) => {
  const back = student(1, {
    studySessions: [closedSession(at, at + 5 * MINUTE, 'self')],
    pauses: [{ ...taken, ended: { at, by: 'study' } }],
    ...extra,
  });
  const request = { asBefore: true, seenUntil: taken.until } as const;
  expectOk(back.takePause(request, LEARNING, ORAL, at + HOUR));
  return back;
};
/** Обычная неделя: `steps` шагов поровну в понедельник и вторник. */
const usual = (n: number, steps: number, extra: Partial<StudentState> = {}) =>
  student(n, {
    steps: [...did(1, steps / 2, 1), ...did(steps / 2 + 1, steps, 2)],
    ...extra,
  });

const week = () => {
  const found = StudyWeek.at(NINE, ORAL);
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

describe('StudyWeekDqs — группе', () => {
  const groupOf = (...students: StudentAr[]) =>
    new StudyWeekDqs(stream, students).work(week());

  it('кто занимался хоть один день — с тем же счётом, что в сводке', () => {
    const minutes = (n: number, spent: number) =>
      student(n, {
        studySessions: [1, 2].map((day) =>
          closedSession(noon(day), noon(day) + spent * MINUTE, 'self'),
        ),
      });
    const students = [
      usual(1, 20),
      minutes(2, 10),
      minutes(3, 9),
      student(4, {}),
    ];

    const group = groupOf(...students);

    expect(group.map((it) => [it.studentId, it.work.steps])).toEqual([
      [who(1).studentId, 20],
      [who(2).studentId, 0],
    ]);
    expect(group[0]?.work.lessons.finished).toHaveLength(2);
    expect(group[0]?.work.projects.finished).toEqual(['Основы']);
    expect(summaryOf(...students).students.map((it) => it.studentId)).toEqual(
      group.map((it) => it.studentId),
    );
  });

  it('ушёл посреди недели или уже после неё — сделанное сделано, счёт один', () => {
    const steps = did(1, 10, 1);
    const gone = student(1, { steps, completedAt: noon(3) }, 'abandoned');

    expect(groupOf(gone)).toEqual(groupOf(student(1, { steps })));
    expect(groupOf(gone)).toHaveLength(1);
  });

  it('сделанное после воскресенья её не меняет', () => {
    const steps = did(1, 9, 3);

    expect(
      groupOf(student(1, { steps: [...steps, ...did(10, 20, 8)] })),
    ).toEqual(groupOf(student(1, { steps })));
  });

  it('никто не занимался — пусто', () => {
    expect(
      groupOf(student(1, {}), student(2, { steps: did(1, 3, 0) })),
    ).toEqual([]);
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

  it('пауза по субботу, в среду короткое занятие и «как было» — полный день один, не судим', () => {
    expect(sections(resumed(pause(START - DAY, END - DAY), noon(3)))).toEqual({
      absent: [],
      weak: [],
      others: [],
      paused: [],
      total: 0,
    });
  });

  it('вступил в понедельник утром и сразу ушёл на паузу — в сводке прошлой недели его нет', () => {
    const came = student(1, { activeSince: END + 8 * HOUR });
    expectOk(came.takePause({ days: 7 }, LEARNING, ORAL, NINE - HOUR / 2));

    expect(sections(came).paused).toEqual([]);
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

  /** Что сказано о прошлой неделе: у человека и в шапке. */
  const seen = (student: StudentAr) => {
    const { studiedBefore, others, weak } = summaryOf(student);
    return [[...others, ...weak][0]?.stepsBefore, studiedBefore];
  };
  const NONE = [undefined, undefined];

  it('на прошлой неделе было меньше двух полных дней — ни у него, ни в шапке; два — сравниваем', () => {
    const since = (activeSince: number) => usual(1, 4, { activeSince });
    const back = (until: number) =>
      usual(1, 4, { pauses: [pause(START - 8 * DAY, until)] });

    // Поток запущен в понедельник днём: на второй неделе сравнить есть с чем
    expect(seen(since(noon(-6)))).toEqual([0, 0]);
    expect(seen(since(noon(-2)))).toEqual([0, 0]);
    expect(seen(since(noon(-1)))).toEqual(NONE);
    expect(seen(back(noon(-2)))).toEqual([0, 0]);
    expect(seen(back(noon(-1)))).toEqual(NONE);
  });

  it('пауза «на неделю», взятая в понедельник в 10:00, — не «неделей раньше 0»', () => {
    const away = usual(1, 4);
    const at = START - 7 * DAY + 10 * HOUR;
    const { until } = expectOk(away.takePause({ days: 7 }, LEARNING, ORAL, at));

    expect(until).toBe(START);
    expect(seen(away)).toEqual(NONE);
  });

  it('пауза идёт с позапрошлой недели, в четверг занятие и «как было» — прошлая неделя вся на паузе', () => {
    const taken = pause(START - 8 * DAY, END + 5 * DAY);

    expect(seen(resumed(taken, noon(4), { steps: did(1, 4, 4) }))).toEqual(
      NONE,
    );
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
