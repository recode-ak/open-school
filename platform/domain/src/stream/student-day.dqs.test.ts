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
import { StudentDayDqs } from './student-day.dqs';

// День студента по учебным проектам. Программа: «Основы» — «Массивы» (шаги 1,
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
) => new StudentDayDqs(stream, StudentAr.restore(stored(status, extra)));

describe('StudentDayDqs.projects', () => {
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

    expect(new StudentDayDqs(long, student).projects(SPAN)).toMatchObject([
      { steps: 1, lessons: { finished: [], started: [], going: ['Функции'] } },
    ]);
  });

  describe('минуты дня', () => {
    const studySessions = [closedSession(NOON - HOUR, NOON + HOUR, 'self')];

    it('один проект — время студента за день', () => {
      const day = dayOf({ steps: [did(1, NOON)], studySessions });

      expect(day.projects(SPAN)).toMatchObject([{ minutes: 120 }]);
    });

    it('два проекта — у обоих нет: сколько ушло на каждый, школа не знает', () => {
      const steps = [did(4, NOON), did(5, NOON + MINUTE)];

      for (const project of dayOf({ steps, studySessions }).projects(SPAN)) {
        expect(project).not.toHaveProperty('minutes');
      }
    });

    it('меньше минуты — нет', () => {
      const [project] = dayOf({ steps: [did(1, NOON)] }).projects(SPAN);

      expect(project).not.toHaveProperty('minutes');
    });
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
