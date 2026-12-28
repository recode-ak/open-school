import { beforeEach, describe, expect, it } from 'bun:test';
import { GetPolisUcDef, PolisErrors } from '@o-scl/domain/polis/contract';
import type { StudentState } from '@o-scl/domain/stream';
import {
  FinishPolisStepsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import { PolisUnavailable } from '../../polis/polis-unavailable';
import {
  BEGUN,
  makeEnv,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
  withStep,
} from '../uc/student-uc.fixture';
import { FinishPolisStepsJob } from './finish-polis-steps.job';

// Разбор: когда берётся за оборванное действие и что делает с ответом. Какие
// шаги повторить — `student-polis-steps.test.ts` домена.

const WAIT = 10_000;
const OTHER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PERIOD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });

let env: ReturnType<typeof makeEnv>;
const run = async () =>
  expectOk(
    await new FinishPolisStepsJob(env.deps, StreamModuleDef).handle(
      Trace.forJob(FinishPolisStepsJobDef),
    ),
  );
const leaving = (extra: Partial<StudentState> = {}) =>
  withStep({ begun: BEGUN, ...extra });
const stored = (uuid = STUDENT) =>
  env.students.restoredOrThrow(uuid).snapshot();

beforeEach(() => {
  env = makeEnv(T0 + WAIT);
  env.seedStreams(streamOf('active'));
  env.seedStudents(leaving());
});

describe('FinishPolisStepsJob', () => {
  it('10 секунд не прошло — операция ещё может ждать polis: не трогает', async () => {
    env.ctx.setNow(T0 + WAIT - 1);

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(env.polis.facade.received).toEqual([]);
    expect(stored().begun).toEqual(BEGUN);
  });

  it('polis принял — действие завершено моментом нажатия, событие ушло', async () => {
    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(stored()).toMatchObject({ status: 'abandoned' });
    expect(stored().begun).toBeUndefined();
    expect(stored().stays?.at(-1)?.gone?.at).toBe(T0);
    expect(env.ctx.published.map(({ name }) => name)).toEqual([
      'stream.student.abandoned',
    ]);
  });

  it('в первый раз записалось, ответ потерян — «уже так»: завершено', async () => {
    const error = PolisErrors.PERIOD_ENDED.make({ periodId: PERIOD });
    env.polis.refuse('leaveParticipation', error);

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('abandoned');
  });

  it('polis отказал — «начато» снято, запись прежняя, в журнале предупреждение', async () => {
    env.polis.refuse('leaveParticipation', PolisErrors.NOT_PARTICIPANT.make());

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('active');
    expect(stored().begun).toBeUndefined();
    expect(env.ctx.published).toEqual([]);
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        meta: expect.objectContaining({ studentId: STUDENT }),
      }),
    );
  });

  it('снова молчит — остаётся, следующий повтор через 10 секунд от этого; прогон кончен', async () => {
    env.seedStudents(leaving(), leaving({ uuid: OTHER }));
    env.polis.refuse('leaveParticipation', SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun).toEqual({ ...BEGUN, calledAt: T0 + WAIT });
    expect(env.polis.written()).toEqual(['leaveParticipation']);
    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(stored(OTHER).begun?.calledAt).toBe(T0 + WAIT);
    expect(await run()).toEqual({ processed: 0, failed: 0 });
  });

  it('сервис людей молчит — записалось ли раньше, неизвестно: ждёт дальше', async () => {
    env.seedStudents(
      studentState('requested', {
        begun: { ...BEGUN, action: 'approve', periodId: PERIOD, by: USER },
      }),
    );
    env.polis.organizers = [USER];
    env.polis.refuse(
      'addParticipant',
      CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'user' }),
    );

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun?.action).toBe('approve');
  });

  it('polis лежит — прогон кончен, «начато» прежнее', async () => {
    env.polis.refuse('getPolis', SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun).toEqual(BEGUN);
  });

  it('записи из polis не прочитать — прогон не падает', async () => {
    env.students.findBegun = async () => {
      throw new PolisUnavailable('polis');
    };

    expect(await run()).toEqual({ processed: 0, failed: 1 });
  });

  it('пока читал polis, действие довела операция — не трогает и второй раз не зовёт', async () => {
    env.polis.on('getPolis', () => {
      env.seedStudents(withStep({ status: 'abandoned', version: 1 }));
    });

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(env.polis.written()).toEqual([]);
    expect(stored().version).toBe(1);
  });

  it('начатых нет — polis не спрошен', async () => {
    env.seedStudents(withStep());

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(env.polis.facade.received).toEqual([]);
  });

  it('поток спрошен у polis один раз на запись, от имени приложения', async () => {
    await run();

    const reads = env.polis.facade.received.filter(
      ({ def }) => def === GetPolisUcDef,
    );
    expect(reads.map(({ caller }) => caller.person())).toEqual([undefined]);
    expect(stored().streamId).toBe(STREAM);
  });
});
