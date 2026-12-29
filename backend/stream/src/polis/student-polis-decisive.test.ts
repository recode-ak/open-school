import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { type StreamPolisStep, StudentPolisSteps } from '@o-scl/domain/stream';
import {
  FinishPolisStepsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { FinishPolisStepsJob } from '../student/job/finish-polis-steps.job';
import { DropStudentUc } from '../student/uc/drop-student.uc';
import {
  makeEnv,
  owner,
  REQ,
  STREAM,
  STUDENT,
  streamOf,
  T0,
  USER,
  withStep,
} from '../student/uc/student-uc.fixture';

// Решающий шаг плана — не последний: отказ до него снимает «начато», всё, что
// после, досылают. Нынешние действия кончаются решающим, поэтому хвост здесь
// дописан к плану: такими будут планы учёбы и «Задач».

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const TAIL: StreamPolisStep = {
  name: 'closeAppTask',
  input: { kind: 'study.lesson', key: 'урок', outcome: 'cancelled' },
};
const WAIT = 60_000;
const PERIOD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const of = StudentPolisSteps.prototype.of;
const spyOnPlan = () => spyOn(StudentPolisSteps.prototype, 'of');
let planned: ReturnType<typeof spyOnPlan>;
/** Что дописано после шагов действия; `first` — его первый шаг. */
let tail: (first: StreamPolisStep | undefined) => readonly StreamPolisStep[];
let env: ReturnType<typeof makeEnv>;
const drop = () =>
  new DropStudentUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM, studentId: STUDENT },
    owner,
    REQ,
  );
/** Разбор после срока. */
const finish = async () => {
  env.ctx.setNow(env.ctx.app.clock() + WAIT);
  const job = new FinishPolisStepsJob(env.deps, StreamModuleDef);
  return expectOk(await job.handle(Trace.forJob(FinishPolisStepsJobDef)));
};
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const written = () => env.polis.written();

beforeEach(() => {
  env = makeEnv(T0);
  tail = () => [TAIL];
  env.seedStreams(streamOf('active'));
  env.seedStudents(
    withStep({ stays: [{ from: T0, came: 'self', periodId: PERIOD }] }),
  );
  planned = spyOnPlan().mockImplementation(function (
    this: StudentPolisSteps,
    student,
  ) {
    const plan = of.call(this, student);
    return plan && { ...plan, steps: [...plan.steps, ...tail(plan.steps[0])] };
  });
});

afterEach(() => planned.mockRestore());

describe('решающий шаг студента не последний', () => {
  it('отказ до решающего снимает «начато», хвост не идёт', async () => {
    env.polis.refuse('leaveParticipation', PolisErrors.CLOSED.make());

    expectErr(await drop(), 'POLIS_CLOSED');
    expect(stored().begun).toBeUndefined();
    expect(stored().status).toBe('active');
    expect(written()).toEqual(['leaveParticipation']);
  });

  it('молчание после решающего — «начато» ждёт, разбор досылает хвост', async () => {
    env.polis.refuse('closeAppTask', SILENT);

    expectErr(await drop(), 'STUDENT_POLIS_SILENT');
    expect(stored().begun).toBeDefined();

    env.polis.recover('closeAppTask');
    env.polis.refuse(
      'leaveParticipation',
      PolisErrors.PERIOD_ENDED.make({ periodId: STUDENT }),
    );

    expect(await finish()).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('abandoned');
    expect(written().slice(-2)).toEqual(['leaveParticipation', 'closeAppTask']);
  });

  it('отказ после решающего — действие не снимают: ждёт, пока пройдёт', async () => {
    env.polis.refuse('closeAppTask', PolisErrors.CLOSED.make());

    expectErr(await drop(), 'STUDENT_POLIS_SILENT');
    expect(stored().begun).toBeDefined();
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({ level: 'error' }),
    );

    expect(await finish()).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun).toBeDefined();
    expect(env.ctx.published).toEqual([]);

    env.polis.recover('closeAppTask');
    expect(await finish()).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('abandoned');
  });

  it('шаг без человека идёт от приложения, а не от нажавшего; с `by` — от человека', async () => {
    tail = () => [
      TAIL,
      { name: 'stopProject', input: { projectId: STREAM, reason: 'Ушёл' } },
    ];

    expectOk(await drop());

    const sent = [
      ...env.polis.facade.received,
      ...env.polis.projects.received,
    ].map(({ def, caller }) => [def.name, caller.subject()?.uuid]);
    expect(sent).toEqual([
      ['getPolis', USER],
      ['leaveParticipation', USER],
      ['closeAppTask', undefined],
      ['stopProject', undefined],
    ]);
  });

  describe('в хвосте ещё шаг с именем решающего', () => {
    const came = { at: T0, how: 'joined' } as const;
    const TWICE = ['leaveParticipation', 'closeAppTask', 'leaveParticipation'];

    beforeEach(() => {
      tail = (first) => (first ? [TAIL, first] : [TAIL]);
    });

    it('отказ на нём — отказ после решающего: «начато» остаётся', async () => {
      env.polis.on('closeAppTask', () =>
        env.polis.refuseOnce('leaveParticipation', PolisErrors.CLOSED.make()),
      );

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      expect(stored().begun).toBeDefined();
      expect(written()).toEqual(TWICE);
    });

    it('`resume` шлёт всё после первого из них', async () => {
      env.polis.refuse('closeAppTask', SILENT);
      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      env.polis.participants = [
        {
          person: { personId: USER },
          periods: [{ periodId: PERIOD, came, gone: { at: T0, how: 'left' } }],
        },
      ];
      env.polis
        .recover('closeAppTask')
        .refuseOnce('leaveParticipation', PolisErrors.NOT_PARTICIPANT.make());

      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(written().slice(2)).toEqual(TWICE);
    });
  });

  describe('решающего в плане нет — участия у записи не было', () => {
    beforeEach(() => {
      env.seedStudents(withStep({ stays: [] }));
    });

    it('отказ хвоста «начато» не снимает: ждёт, пока пройдёт', async () => {
      env.polis.refuse('closeAppTask', PolisErrors.CLOSED.make());

      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      expect(stored().begun).toBeDefined();

      env.polis.recover('closeAppTask');
      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('abandoned');
    });
  });

  describe('повтор отказан на решающем, а он уже записан — `resume`', () => {
    const came = { at: T0, how: 'joined' } as const;

    beforeEach(async () => {
      env.polis.refuse('closeAppTask', SILENT);
      expectErr(await drop(), 'STUDENT_POLIS_SILENT');
      env.polis.participants = [
        {
          person: { personId: USER },
          periods: [{ periodId: PERIOD, came, gone: { at: T0, how: 'left' } }],
        },
      ];
      env.polis.refuse(
        'leaveParticipation',
        PolisErrors.NOT_PARTICIPANT.make(),
      );
    });

    it('хвост дослан — действие завершено', async () => {
      env.polis.recover('closeAppTask');

      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('abandoned');
      expect(stored().begun).toBeUndefined();
      expect(written().at(-1)).toBe('closeAppTask');
    });

    it('хвост не прошёл — «начато» ждёт', async () => {
      expect(await finish()).toEqual({ processed: 0, failed: 1 });
      expect(stored().begun).toBeDefined();
      expect(written().at(-1)).toBe('closeAppTask');
    });
  });
});
