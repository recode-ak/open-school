import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { StreamAr } from './stream/stream.ar';
import { stored as streamStored } from './stream/stream.fixture';
import { StudentAr } from './student/student.ar';
import {
  completed,
  DAY,
  input,
  issued,
  MENTOR,
  openSession,
  STEP_1,
  stored,
  T0,
  USER,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { StudentFinishDcs } from './student-finish.dcs';

// Каким методом завершается каждое начатое действие. Что метод меняет —
// `student.ar.test.ts`; здесь — выбор метода, момент и автор из «начатого».

type Finished = `stream.student.${'reinstated' | 'abandoned'}`;
const PERIOD = '77777777-7777-4777-8777-777777777777';
const FIRST = '88888888-8888-4888-8888-888888888888';
const AT = T0 + 60 * DAY;
const streamOf = (status: 'enrollment' | 'active') =>
  StreamAr.restore(
    streamStored(status, {
      contentSnapshot: [
        {
          projectId: PERIOD,
          projectTitle: 'П1',
          lessons: [{ lessonId: PERIOD, lessonTitle: 'У1', stepIds: [FIRST] }],
        },
      ],
    }),
  );
const of = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, extra));
const studying = () =>
  of('active', {
    activeSince: T0,
    steps: [issued(STEP_1, T0)],
    lapseWarnings: { studentAt: T0 + 50 * DAY, mentorAt: T0 + 53 * DAY },
  });
const begun = (
  student: StudentAr,
  op: 'approve' | 'reinstate' | 'reenroll' | 'drop',
) => {
  expectOk(student.begin(op, { by: MENTOR, periodId: PERIOD }, AT));
  return student;
};
const lapsing = () => {
  const student = studying();
  const facts = { streamRunning: true, awaitsOutcome: false, idleTermDays: 30 };
  expectOk(student.beginLapse(AT, facts));
  return student;
};
const finish = (
  student: StudentAr,
  streamStatus: 'enrollment' | 'active' = 'active',
) => {
  new StudentFinishDcs(streamOf(streamStatus), student).finish();
  return {
    status: student.snapshot().status,
    begun: student.begun(),
    events: student.pullEvents().map((event) => event.name),
  };
};

describe('StudentFinishDcs.finish', () => {
  describe.each<[string, () => StudentAr]>([
    ['записался', () => expectOk(StudentAr.createBegun(input, PERIOD, AT))],
    ['записался снова', () => begun(of('abandoned'), 'reenroll')],
  ])('%s', (_, student) => {
    it('поток в наборе — зачислен и ждёт запуска', () => {
      const ar = student();

      expect(finish(ar, 'enrollment')).toEqual({
        status: 'enrolled',
        begun: undefined,
        events: ['stream.student.enrolled'],
      });
      expect(ar.hasNoSteps()).toBe(true);
    });

    it('поток тем временем запущен — учится с первого шага', () => {
      const ar = student();

      expect(finish(ar)).toEqual({
        status: 'active',
        begun: undefined,
        events: ['stream.student.enrolled'],
      });
      expect(ar.currentStepId()).toBe(FIRST);
      expect(ar.snapshot()).toMatchObject({
        activeSince: AT,
        steps: [issued(FIRST, AT)],
      });
    });
  });

  it.each<[string, () => StudentAr, StudentState['status'], Finished]>([
    [
      'вернули',
      () => begun(of('abandoned'), 'reinstate'),
      'active',
      'stream.student.reinstated',
    ],
    [
      'ушёл',
      () => begun(studying(), 'drop'),
      'abandoned',
      'stream.student.abandoned',
    ],
    ['перестал учиться', lapsing, 'abandoned', 'stream.student.abandoned'],
  ])('%s: статус, событие, «начато» снято', (_, student, status, event) => {
    expect(finish(student())).toEqual({
      status,
      begun: undefined,
      events: [event],
    });
  });

  it('принят: учится с первого шага потока', () => {
    const student = begun(of('requested'), 'approve');

    expect(finish(student)).toMatchObject({ status: 'active' });
    expect(student.currentStepId()).toBe(FIRST);
  });

  it.each(['advanced', 'not_advanced', 'unfinished'] as const)(
    'исход %s: автор и момент — из начатого',
    (outcome) => {
      const student = studying();
      expectOk(student.beginOutcome(outcome, USER, AT));

      expect(finish(student).status).toBe(outcome);
      expect(student.snapshot()).toMatchObject({
        outcomeBy: USER,
        completedAt: AT,
      });
    },
  );

  it('завершил шаг: пройден моментом нажатия', () => {
    const student = of('active', {
      currentStepId: FIRST,
      steps: [issued(FIRST, T0)],
      studySessions: [openSession(AT)],
    });
    expectOk(student.beginStep(FIRST, AT));

    expect(finish(student).begun).toBeUndefined();
    expect(student.snapshot().steps).toEqual([completed(FIRST, T0, AT)]);
  });

  it('программу дополнили за пройденным шагом — выдан следующий', () => {
    const student = of('active', {
      currentStepId: STEP_1,
      steps: [completed(STEP_1, T0, T0)],
      studySessions: [openSession(AT)],
    });
    const lesson = {
      lessonId: PERIOD,
      lessonTitle: 'У1',
      stepIds: [STEP_1, FIRST],
    };
    const stream = StreamAr.restore(
      streamStored('active', {
        contentSnapshot: [
          { projectId: PERIOD, projectTitle: 'П1', lessons: [lesson] },
        ],
      }),
    );
    expectOk(student.beginStep(STEP_1, AT));
    const started = student.begun();

    new StudentFinishDcs(stream, student).finish();

    expect(student.begun()).toBeUndefined();
    expect(student.currentStepId()).toBe(FIRST);
    expect(started && student.hasDone(started)).toBe(true);
  });

  it('ничего не начато — исключение', () => {
    expect(() => finish(studying())).toThrow('завершать нечего');
  });
});
