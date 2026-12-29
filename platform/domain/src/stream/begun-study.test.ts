import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { BegunStudy } from './begun-study';
import { StreamAr } from './stream/stream.ar';
import { MENTOR, stored as streamStored, T1 } from './stream/stream.fixture';
import { StudentAr } from './student/student.ar';
import {
  issued,
  STEP_1,
  STUDENT,
  stored,
  T0,
  USER,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';

// Какие шаги из места студента — `study-goals.dcs.test.ts`; здесь — что шаги
// считаются по копии с завершённым действием и что из них запомнит запись.

const study = new BegunStudy({
  ids: {
    polisId: testUuid(900),
    studentGoalId: (id: string, n: number) =>
      id === STUDENT ? testUuid(n) : id,
    studyGoalId: (_: string, __: string, n: number) => testUuid(10 + n),
  },
});
const running = () => StreamAr.restore(streamStored('active'));
const enrolling = () => StreamAr.restore(streamStored('enrollment'));
const record = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, extra));
const leaving = () => {
  const student = record('active', {
    steps: [issued(STEP_1, T0)],
    goals: [
      {
        goalId: testUuid(1),
        projects: [{ goalId: testUuid(11), projectId: testUuid(3) }],
      },
    ],
  });
  expectOk(student.begin('drop', { by: USER }, T1));
  return student;
};

describe('BegunStudy: шаги', () => {
  it('уход — по записи, какой она станет; сама запись прежняя', () => {
    const student = leaving();
    const before = student.snapshot();

    const steps = study.ofStudent(running(), student);

    expect(steps.map(({ name }) => name)).toEqual([
      'stopProject',
      'stopProject',
    ]);
    expect(student.snapshot()).toEqual(before);
  });

  it('запуск — каждому зачисленному, по дню записи, затем по id', () => {
    const [a, b, c] = [testUuid(51), testUuid(52), testUuid(53)];
    const at = (uuid: string, enrolledAt: number) =>
      record('enrolled', { uuid, enrolledAt });
    const stream = enrolling();

    const steps = study.ofLaunch(
      stream,
      [at(b, T0), at(c, T0 - 1), at(a, T0), record('declined')],
      { by: MENTOR, at: T1 },
    );

    expect(
      steps
        .filter(({ name }) => name === 'createProject')
        .map(({ study: mark }) => mark?.studentId),
    ).toEqual([c, a, b]);
    expect(steps).toHaveLength(12);
    expect(stream.isRunning()).toBe(false);
  });

  it('поток не запустить — шагов нет', () => {
    const steps = study.ofLaunch(running(), [record('enrolled')], {
      by: MENTOR,
      at: T1,
    });

    expect(steps).toEqual([]);
  });
});

describe('BegunStudy: завершение потока', () => {
  const goals = [{ goalId: testUuid(1), projects: [] }];

  it('открытые цели ушедших остановлены; без целей и у закрытых — нечего', () => {
    const closed = goals.map((it) => ({ ...it, closed: true }));
    const steps = study.ofCompletion(running(), [
      record('abandoned', { goals }),
      record('abandoned', { uuid: testUuid(51), goals: closed }),
      record('abandoned', { uuid: testUuid(52) }),
    ]);

    expect(steps).toMatchObject([
      {
        name: 'stopProject',
        input: { projectId: testUuid(1) },
        study: { studentId: STUDENT },
      },
    ]);
    expect(steps).toHaveLength(1);
  });

  it('учащегося не трогают: его цели завершением не меняют', () => {
    const student = record('active', { goals, steps: [issued(STEP_1, T0)] });

    expect(study.ofCompletion(running(), [student])).toEqual([]);
  });
});

describe('BegunStudy: чьи имена нужны', () => {
  it('тех, кому заводят цель; остальных — нет', () => {
    const enrolled = record('enrolled');
    const left = leaving();
    const launch = study.ofLaunch(enrolling(), [enrolled], {
      by: MENTOR,
      at: T1,
    });

    expect(BegunStudy.newcomers([enrolled], launch)).toEqual([USER]);
    expect(
      BegunStudy.newcomers([left], study.ofStudent(running(), left)),
    ).toEqual([]);
  });
});

describe('BegunStudy: ссылки записи', () => {
  const launch = () =>
    study.ofLaunch(enrolling(), [record('enrolled')], { by: MENTOR, at: T1 });

  it('сделано всё — запомнено последнее', () => {
    const steps = launch();
    const student = record('active');

    expect(BegunStudy.link([student], steps, T1)).toEqual([student]);
    expect(student.study()).toEqual(steps[3]?.study?.links ?? { goals: [] });
    expect(student.study().lesson).toBeDefined();
  });

  it('последний шаг пропущен — запомнено то, что до него', () => {
    const steps = launch();
    const student = record('active');

    BegunStudy.link([student], steps.slice(0, 3), T1);

    expect(student.study().goals).toHaveLength(1);
    expect(student.study().lesson).toBeUndefined();
  });

  it('пропущено всё или шаги чужие — запись не тронута', () => {
    const steps = launch();
    const own = record('active');
    const other = record('active', { uuid: testUuid(77) });

    expect(BegunStudy.link([own], [], T1)).toEqual([]);
    expect(BegunStudy.link([other], steps, T1)).toEqual([]);
    expect(own.snapshot().version).toBe(0);
  });
});
