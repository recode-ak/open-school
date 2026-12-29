import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { StreamAr } from './stream/stream.ar';
import { stored as storedStream } from './stream/stream.fixture';
import { StudentAr } from './student/student.ar';
import {
  closedSession,
  completed,
  MINUTE,
  stored,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { StudentWorkDqs } from './student-work.dqs';

// День студента по учебным проектам и в программе. Программа: «Основы» — «Массивы» (шаги 1,
// 2), «Объекты» (3, 4); «Игра» — «Поле» (5, 6). Счёт шагов и уроков —
// `StudentSpan`, его правила держит `study-day.dqs.test.ts`.

const HOUR = 60 * MINUTE;
const MIDNIGHT = Date.UTC(2026, 11, 29, 19);
const SPAN = { from: MIDNIGHT - 24 * HOUR, to: MIDNIGHT };
const NOON = MIDNIGHT - 12 * HOUR;
const BEFORE = SPAN.from - HOUR;

const step = (n: number) => testUuid(n);
const lesson = (n: number, lessonTitle: string, ...steps: number[]) => ({
  lessonId: testUuid(100 + n),
  lessonTitle,
  stepIds: steps.map(step),
});
const BASICS = testUuid(201);
const GAME = testUuid(202);
const stream = StreamAr.restore(
  storedStream('active', {
    contentSnapshot: [
      {
        projectId: BASICS,
        projectTitle: 'Основы',
        lessons: [lesson(1, 'Массивы', 1, 2), lesson(2, 'Объекты', 3, 4)],
      },
      {
        projectId: GAME,
        projectTitle: 'Игра',
        lessons: [lesson(3, 'Поле', 5, 6)],
      },
    ],
  }),
);
const did = (n: number, at: number) => completed(step(n), at - MINUTE, at);
const dayOf = (
  extra: Partial<StudentState>,
  status: StudentState['status'] = 'active',
) => new StudentWorkDqs(stream, StudentAr.restore(stored(status, extra)));

describe('StudentWorkDqs.projects', () => {
  it('шаги двух проектов — по строке на проект, счёт свой у каждого', () => {
    const steps = [
      did(1, BEFORE),
      did(2, BEFORE),
      did(3, BEFORE),
      did(4, NOON),
      did(5, NOON + MINUTE),
    ];

    expect(dayOf({ steps }).projects(SPAN)).toEqual([
      {
        projectId: BASICS,
        steps: 1,
        lessons: { finished: ['Объекты'], started: [], going: [] },
        isDone: true,
      },
      {
        projectId: GAME,
        steps: 1,
        lessons: { finished: [], started: ['Поле'], going: [] },
        isDone: false,
      },
    ]);
  });

  it('урок начат раньше и не закончен — «идёт»', () => {
    const long = StreamAr.restore(
      storedStream('active', {
        contentSnapshot: [
          {
            projectId: BASICS,
            projectTitle: 'Основы',
            lessons: [lesson(1, 'Функции', 1, 2, 3)],
          },
        ],
      }),
    );
    const steps = [did(1, BEFORE), did(2, NOON)];
    const student = StudentAr.restore(stored('active', { steps }));

    expect(new StudentWorkDqs(long, student).projects(SPAN)).toMatchObject([
      { steps: 1, lessons: { finished: [], started: [], going: ['Функции'] } },
    ]);
  });

  it('ушедший в тот же день: сделанное до ухода считается', () => {
    const day = dayOf({ steps: [did(1, NOON)] }, 'abandoned');

    expect(day.projects(SPAN)).toHaveLength(1);
  });

  it('занятие без шагов — записывать нечего', () => {
    const studySessions = [closedSession(NOON, NOON + HOUR, 'self')];

    expect(dayOf({ studySessions }).projects(SPAN)).toEqual([]);
  });

  it('запись на поток, не подтверждённая polis, не считается', () => {
    const begun = { action: 'enroll', at: NOON, calledAt: NOON } as const;

    expect(dayOf({ steps: [did(1, NOON)], begun }).projects(SPAN)).toEqual([]);
  });
});

describe('StudentWorkDqs.program', () => {
  it('место и сделанное: какой проект идёт и сколько уроков пройдено', () => {
    const steps = [did(1, BEFORE), did(2, NOON), did(3, NOON + MINUTE)];

    expect(dayOf({ steps }).program(SPAN)).toEqual({
      projects: 2,
      steps: 2,
      touched: {
        finished: [],
        started: [],
        going: [
          { number: 1, title: 'Основы', lessons: { passed: 1, total: 2 } },
        ],
      },
      isDone: false,
    });
  });

  it('проект закончен, следующий начат', () => {
    const steps = [1, 2, 3].map((n) => did(n, BEFORE));

    expect(
      dayOf({ steps: [...steps, did(4, NOON), did(5, NOON + 1)] }).program(
        SPAN,
      ),
    ).toMatchObject({
      steps: 2,
      touched: { finished: [{ number: 1 }], started: [{ number: 2 }] },
      isDone: false,
    });
  });

  it('сделанное после дня его слов не меняет', () => {
    const steps = [did(1, NOON)];
    const that = dayOf({ steps }).program(SPAN);
    const later = [2, 3, 4, 5, 6].map((n) => did(n, SPAN.to + n * MINUTE));

    expect(dayOf({ steps: [...steps, ...later] }).program(SPAN)).toEqual(that);
  });

  it('последний шаг программы — программа пройдена', () => {
    const steps = [1, 2, 3, 4, 5].map((n) => did(n, BEFORE));

    expect(
      dayOf({ steps: [...steps, did(6, NOON)] }).program(SPAN),
    ).toMatchObject({ touched: { finished: [{ number: 2 }] }, isDone: true });
  });

  it('уроки без шагов в счёт не идут: пройти их нельзя', () => {
    const empty = StreamAr.restore(
      storedStream('active', {
        contentSnapshot: [
          {
            projectId: BASICS,
            projectTitle: 'Основы',
            lessons: [
              lesson(1, 'Массивы', 1),
              lesson(2, 'Объекты', 2),
              lesson(3, 'Скоро'),
            ],
          },
        ],
      }),
    );
    const student = StudentAr.restore(
      stored('active', { steps: [did(1, NOON)] }),
    );

    expect(new StudentWorkDqs(empty, student).program(SPAN)).toMatchObject({
      touched: { started: [{ lessons: { passed: 1, total: 2 } }] },
    });
  });

  it('минуты — все за день, и при двух проектах; меньше одной — поля нет', () => {
    const steps = [did(4, NOON), did(5, NOON + MINUTE)];
    const studySessions = [closedSession(NOON - HOUR, NOON + HOUR, 'self')];

    expect(dayOf({ steps, studySessions }).program(SPAN)?.minutes).toBe(120);
    expect(dayOf({ steps }).program(SPAN)).not.toHaveProperty('minutes');
  });

  it('шагов нет или записи на поток polis не подтвердил — записывать нечего', () => {
    const studySessions = [closedSession(NOON, NOON + HOUR, 'self')];
    const begun = { action: 'enroll', at: NOON, calledAt: NOON } as const;

    expect(dayOf({ studySessions }).program(SPAN)).toBeUndefined();
    expect(
      dayOf({ steps: [did(1, NOON)], begun }).program(SPAN),
    ).toBeUndefined();
  });
});

describe('StudentWorkDqs — неделя', () => {
  const WEEK = { from: SPAN.to - 7 * 24 * HOUR, to: SPAN.to };
  const TUESDAY = WEEK.from + 36 * HOUR;

  it('шаги разных дней складываются: урок, начатый и законченный на неделе, — закончен', () => {
    const steps = [did(1, TUESDAY), did(2, NOON), did(3, NOON + MINUTE)];
    const week = dayOf({ steps });

    expect(week.projects(WEEK)).toMatchObject([
      {
        steps: 3,
        lessons: { finished: ['Массивы'], started: ['Объекты'], going: [] },
      },
    ]);
    expect(week.program(WEEK)).toMatchObject({
      steps: 3,
      touched: { started: [{ number: 1, lessons: { passed: 1, total: 2 } }] },
    });
  });

  it('ушёл посреди недели — сделанное до ухода на месте', () => {
    const steps = [did(1, TUESDAY)];
    const left = dayOf({ steps }, 'abandoned');

    expect(left.projects(WEEK)).toEqual(dayOf({ steps }).projects(WEEK));
    expect(left.program(WEEK)).toEqual(dayOf({ steps }).program(WEEK));
  });

  it('воскресенье 23:59 — эта неделя, понедельник 0:00 — следующая', () => {
    expect(dayOf({ steps: [did(1, WEEK.to - 1)] }).projects(WEEK)).toHaveLength(
      1,
    );
    expect(dayOf({ steps: [did(1, WEEK.to)] }).projects(WEEK)).toEqual([]);
  });
});
