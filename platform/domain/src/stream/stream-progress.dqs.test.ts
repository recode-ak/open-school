import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { testUuid } from 'dmg-core/testing';
import { SchoolDay } from './school-day';
import { StreamAr } from './stream/stream.ar';
import { stored as streamStored } from './stream/stream.fixture';
import { StreamProgressDqs } from './stream-progress.dqs';
import { StudentAr } from './student/student.ar';
import { stored } from './student/student.fixture';
import type { StudentState } from './student/student.state';

// Список студентов потока (`platform/domain/docs/stream.md` §8): `build(at)` —
// строки на студента потока с доменной классификацией `standing` и порядком,
// и сводка по тем же строкам. Отставание — `StreamMembersDqs.roster`, прогресс и
// темп — `StudentProgressDqs`: здесь проверяется сборка, а не их расчёты.

const HOUR = 3_600_000;
const MIN = 60_000;
const DAY_HOURS = 24;
const AT = Date.UTC(2026, 7, 1, 12);

const [S1, S2, S3, S4] = [1, 2, 3, 4].map((n) => testUuid(n, '33333333')) as [
  string,
  string,
  string,
  string,
];
const STEPS = [S1, S2, S3, S4];
const OTHER_STREAM = '99999999-9999-4999-8999-999999999999';

// Один проект, один урок, четыре шага: 0/4 … 4/4 дают 0, 25, 50, 75, 100%.
const stream = StreamAr.restore(
  streamStored('active', {
    contentSnapshot: [
      {
        projectId: testUuid(1, '11111111'),
        projectTitle: 'Введение',
        lessons: [
          {
            lessonId: testUuid(1, '22222222'),
            lessonTitle: 'Урок 1',
            stepIds: STEPS,
          },
        ],
      },
    ],
  }),
);

/**
 * Студент потока: первые `done` шагов пройдены, последняя активность —
 * `hoursAgo` часов назад. `done = 0` — шагов нет (часы 0, не отстаёт).
 */
const member = (
  n: number,
  status: StudentState['status'],
  done: number,
  hoursAgo = 1,
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore(
    stored(status, {
      uuid: testUuid(n),
      userId: testUuid(n, '11111111'),
      steps: STEPS.slice(0, done).map((stepId) => ({
        stepId,
        status: 'completed' as const,
        issuedAt: AT - hoursAgo * HOUR - MIN,
        completedAt: AT - hoursAgo * HOUR,
      })),
      ...extra,
    }),
  );

const SCHOOL_DAY = new SchoolDay(LocalZone.of('Asia/Oral'));
const rowsOf = (...students: StudentAr[]) =>
  new StreamProgressDqs(stream, students, SCHOOL_DAY).build(AT).students;
const summaryOf = (...students: StudentAr[]) =>
  new StreamProgressDqs(stream, students, SCHOOL_DAY).build(AT).summary;
const idsOf = (...students: StudentAr[]) =>
  rowsOf(...students).map((row) => row.studentId);
const id = (n: number) => testUuid(n);

describe('StreamProgressDqs.build: строки — состав строки', () => {
  it('строка на студента потока: запись, пользователь, standing, прогресс и сырое отставание', () => {
    const rows = rowsOf(member(1, 'active', 1, 3));

    expect(rows).toEqual([
      {
        studentId: id(1),
        userId: testUuid(1, '11111111'),
        standing: 'on_track',
        progress: { completed: 1, total: 4, percent: 25 },
        lag: {
          lagLevel: 'on_track',
          hoursSinceLastActivity: 3,
          inactiveDays: 0,
          hasActivity: true,
        },
      },
    ]);
  });

  it('студент другого потока в список не попадает', () => {
    const foreign = member(2, 'active', 1, 1, { streamId: OTHER_STREAM });

    expect(idsOf(member(1, 'active', 1), foreign)).toEqual([id(1)]);
  });
});

describe('StreamProgressDqs.build: строки — порядок', () => {
  it('critical → awaiting_outcome → lagging → on_track → завершённые', () => {
    const order = idsOf(
      member(1, 'advanced', 4, 1),
      member(2, 'active', 1, 1),
      member(3, 'active', 1, 5 * DAY_HOURS),
      member(4, 'active', 4, 1),
      member(5, 'active', 1, 8 * DAY_HOURS),
    );

    expect(order).toEqual([id(5), id(4), id(3), id(2), id(1)]);
  });

  it('внутри группы — по убыванию процента прогресса', () => {
    const order = idsOf(
      member(1, 'active', 1, 1),
      member(2, 'active', 3, 1),
      member(3, 'active', 2, 1),
    );

    expect(order).toEqual([id(2), id(3), id(1)]);
  });

  it('ничья по проценту — порядок входа', () => {
    const order = idsOf(
      member(5, 'active', 2, 1),
      member(3, 'active', 2, 1),
      member(4, 'active', 3, 1),
    );

    expect(order).toEqual([id(4), id(5), id(3)]);
  });

  it('завершённые — один ранг: по проценту, а не по виду исхода; ничья — порядок входа', () => {
    const order = idsOf(
      member(1, 'abandoned', 1, 1),
      member(2, 'unfinished', 2, 1),
      member(3, 'advanced', 4, 1),
      member(4, 'not_advanced', 2, 1),
    );

    expect(order).toEqual([id(3), id(2), id(4), id(1)]);
  });
});

describe('StreamProgressDqs.build: сводка', () => {
  const all = () => [
    member(1, 'active', 1, 8 * DAY_HOURS),
    member(2, 'active', 4, 1),
    member(3, 'active', 1, 5 * DAY_HOURS),
    member(4, 'active', 1, 1),
    member(5, 'advanced', 4, 1),
    member(10, 'advanced', 4, 1),
    member(6, 'not_advanced', 4, 1),
    member(7, 'unfinished', 2, 1),
    member(8, 'abandoned', 1, 1),
    member(11, 'abandoned', 1, 1),
    member(12, 'abandoned', 1, 1),
  ];

  // Счётчики разные (passed 2, left 3), чтобы подмена одного другим не прошла;
  // студент другого потока в сводку не входит.
  it('счётчики: «ждёт итога» входит в учащихся и считается отдельно; чужой поток не считается', () => {
    const foreign = member(9, 'active', 1, 1, { streamId: OTHER_STREAM });

    expect(summaryOf(...all(), foreign)).toEqual({
      total: 11,
      studying: 4,
      left: 3,
      passed: 2,
      notMastered: 1,
      unfinished: 1,
      awaitingOutcome: 1,
      paused: 0,
    });
  });
});

// Пауза (SC-12, К-5): у взявшего паузу — своё положение при любом отставании и
// последний день паузы днём школы; «на паузе» — часть учащихся.
// Пауза по 4 августа включительно: конец — начало 5 августа в зоне школы
// (UTC+5), взята сутки назад.
const PAUSE_UNTIL = Date.UTC(2026, 7, 4, 19);
const onPause = (n: number, done: number, hoursAgo: number) =>
  member(n, 'active', done, hoursAgo, {
    pauses: [
      { takenAt: AT - DAY_HOURS * HOUR, until: PAUSE_UNTIL, extensions: 0 },
    ],
  });
const build = (...students: StudentAr[]) =>
  new StreamProgressDqs(stream, students, SCHOOL_DAY).build(AT);

describe('StreamProgressDqs.build: пауза', () => {
  it('на паузе при отставании critical — paused и последний день паузы днём школы', () => {
    const [row] = build(onPause(1, 1, 9 * DAY_HOURS)).students;

    expect(row?.standing).toBe('paused');
    expect(row?.pauseLastDay).toBe('2026-08-04');
  });

  it('без паузы последнего дня в строке нет', () => {
    const [row] = build(member(1, 'active', 1, 1)).students;

    expect(row).not.toHaveProperty('pauseLastDay');
  });

  it('на паузе — после идущих в темпе, до завершённых и ушедших', () => {
    const order = build(
      member(1, 'advanced', 4, 1),
      onPause(2, 3, 9 * DAY_HOURS),
      member(3, 'active', 1, 1),
      member(4, 'abandoned', 1, 1),
    ).students.map((row) => row.studentId);

    expect(order).toEqual([id(3), id(2), id(1), id(4)]);
  });

  it('сводка: на паузе — часть учащихся и считается отдельно', () => {
    const { summary } = build(
      onPause(1, 1, 9 * DAY_HOURS),
      onPause(2, 2, 1),
      member(3, 'active', 4, 1),
      member(4, 'active', 1, 1),
      member(5, 'abandoned', 1, 1),
    );

    expect(summary).toEqual({
      total: 5,
      studying: 4,
      left: 1,
      passed: 0,
      notMastered: 0,
      unfinished: 0,
      awaitingOutcome: 1,
      paused: 2,
    });
  });

  it('охранный: программа пройдена на паузе (зачёт синхронизацией) — awaiting_outcome сильнее паузы', () => {
    const [row] = build(onPause(1, 4, 9 * DAY_HOURS)).students;

    expect(row?.standing).toBe('awaiting_outcome');
  });
});
