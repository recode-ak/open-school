import { beforeEach, describe, expect, it } from 'bun:test';
import { GetPolisUcDef, PolisErrors } from '@o-scl/domain/polis/contract';
import type { StreamParticipant, StudentState } from '@o-scl/domain/stream';
import {
  FinishPolisStepsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { ServiceUnavailable, Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import {
  BEGUN,
  makeEnv,
  OTHER_STREAM,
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

const WAIT = 60_000;
const OTHER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PERIOD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const NO_POLIS = { polisId: STREAM };
const INTERNAL = CoreErrors.SERVER_INTERNAL.make();
const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
/** Отказ, которого установленный polis школы ещё не знает (ядро, D-181). */
const UNKNOWN = CoreErrors.SERVICE_REFUSED.make({
  service: 'polis',
  code: 'POLIS_NEW_RULE',
});

let env: ReturnType<typeof makeEnv>;
const newJob = () => new FinishPolisStepsJob(env.deps, StreamModuleDef);
const run = async (job = newJob()) =>
  expectOk(await job.handle(Trace.forJob(FinishPolisStepsJobDef)));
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
  it('60 секунд не прошло — операция ещё может ждать polis: не трогает', async () => {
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

  it('отказ на нажатие человека — ему событие с причиной и названием потока', async () => {
    env.seedStreams(streamOf('active', { title: 'Fullstack JS' }));
    env.seedStudents(leaving({ begun: { ...BEGUN, by: USER } }));
    env.polis.refuse('leaveParticipation', PolisErrors.NOT_PARTICIPANT.make());

    await run();

    expect(env.ctx.published).toMatchObject([
      {
        name: 'stream.student.actionCancelled',
        payload: {
          by: USER,
          streamId: STREAM,
          streamTitle: 'Fullstack JS',
          action: 'drop',
          reason: PolisErrors.NOT_PARTICIPANT.label,
        },
      },
    ]);
  });

  describe('polis отказал повтору — прошёл ли первый вызов, говорят участники', () => {
    const REFUSED = CoreErrors.ACCESS_DENIED.make({
      rule: 'canLeave',
      denyMessage: 'Нельзя',
    });
    const ended = (): StreamParticipant => ({
      person: { personId: USER },
      periods: [
        {
          periodId: PERIOD,
          came: { at: T0, how: 'joined' },
          gone: { at: T0, how: 'left' },
        },
      ],
    });

    beforeEach(() => {
      env.seedStudents(
        leaving({ stays: [{ from: T0, came: 'self', periodId: PERIOD }] }),
      );
      env.polis.refuse('leaveParticipation', REFUSED);
    });

    it('период уже кончен — уход состоялся: завершён, событие ушло', async () => {
      env.polis.participants = [ended()];

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('abandoned');
      expect(env.ctx.published.map(({ name }) => name)).toEqual([
        'stream.student.abandoned',
      ]);
    });

    it('период идёт — ухода не было: «начато» снято', async () => {
      const [period] = ended().periods;
      env.polis.participants = [
        {
          person: { personId: USER },
          periods: period ? [{ periodId: PERIOD, came: period.came }] : [],
        },
      ];

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('active');
      expect(stored().begun).toBeUndefined();
    });

    it('отказ незнаком, а период кончен — уход состоялся: завершён', async () => {
      env.polis.refuse('leaveParticipation', UNKNOWN);
      env.polis.participants = [ended()];

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('abandoned');
    });

    it('отказ незнаком, ухода не было — снято: человеку причина, в журнал код polis', async () => {
      env.seedStudents(leaving({ begun: { ...BEGUN, by: USER } }));
      env.polis.refuse('leaveParticipation', UNKNOWN);

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('active');
      expect(stored().begun).toBeUndefined();
      expect(env.ctx.published).toMatchObject([
        { payload: { by: USER, reason: 'Сейчас это сделать нельзя' } },
      ]);
      expect(env.ctx.logs).toMatchObject([
        {
          level: 'warn',
          message:
            'polis отказал начатому действию: leaveParticipation — POLIS_NEW_RULE',
          meta: { studentId: STUDENT, code: 'POLIS_NEW_RULE' },
        },
      ]);
    });

    it.each([
      ['polis молчит', SILENT],
      ['чтение сорвалось', INTERNAL],
      ['отказ чтению незнаком', UNKNOWN],
    ])('%s — запись ждёт: снять нечем подтвердить', async (_, error) => {
      env.polis.refuse('getParticipants', error);

      expect(await run()).toEqual({ processed: 0, failed: 1 });
      expect(stored().begun?.action).toBe('drop');
    });
  });

  it('снова молчит — остаётся, следующий повтор через 60 секунд от этого; прогон кончен', async () => {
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

  // Прогон кончает только молчание polis: одна запись не держит остальные
  it.each([
    ['полис не прочитан', 'getPolis', INTERNAL, 'warn'],
    [
      'полиса потока нет',
      'getPolis',
      PolisErrors.NOT_FOUND.make(NO_POLIS),
      'error',
    ],
    ['шаг сорвался', 'leaveParticipation', INTERNAL, 'warn'],
    [
      'шаг столкнулся с чужим',
      'leaveParticipation',
      CoreErrors.VERSION_CONFLICT.make({ aggregate: 'polis', uuid: STREAM }),
      'error',
    ],
  ] as const)(
    '%s — запись ждёт, следующая доведена, в журнале — чья, шаг и код',
    async (_, step, error, level) => {
      env.seedStudents(leaving(), leaving({ uuid: OTHER }));
      env.polis.refuseOnce(step, error);

      expect(await run()).toEqual({ processed: 1, failed: 1 });
      expect(stored().begun?.action).toBe('drop');
      expect(stored(OTHER).status).toBe('abandoned');
      expect(env.ctx.logs).toContainEqual(
        expect.objectContaining({
          level,
          meta: expect.objectContaining({
            studentId: STUDENT,
            step,
            code: error.code,
          }),
        }),
      );
    },
  );

  it.each([
    ['отказывает — ошибка одна', PolisErrors.NOT_FOUND.make(NO_POLIS), 'error'],
    ['срывается — предупреждение одно', INTERNAL, 'warn'],
  ] as const)(
    'polis без конца %s, «начато» цело, попытки идут',
    async (_, error, level) => {
      env.polis.refuse('getPolis', error);
      const job = newJob();

      for (let i = 0; i < 3; i++) {
        expect(await run(job)).toEqual({ processed: 0, failed: 1 });
      }
      expect(env.ctx.logs).toMatchObject([
        {
          level,
          meta: { studentId: STUDENT, step: 'getPolis', code: error.code },
        },
      ]);

      env.polis.recover('getPolis');
      expect(await run(job)).toEqual({ processed: 1, failed: 0 });
    },
  );

  it('запись не сохранилась — в журнале ошибка с её id, следующая доведена', async () => {
    env.seedStudents(leaving(), leaving({ uuid: OTHER }));
    env.students.failOn(STUDENT);
    const job = newJob();

    expect(await run(job)).toEqual({ processed: 1, failed: 1 });
    expect(stored(OTHER).status).toBe('abandoned');
    env.ctx.setNow(T0 + 2 * WAIT);
    expect(await run(job)).toEqual({ processed: 0, failed: 1 });
    const failed = {
      level: 'error',
      message: 'Начатое действие не доведено',
      meta: { studentId: STUDENT },
    };
    expect(env.ctx.logs).toMatchObject([failed]);

    env.polis.on('getPolis', () => {
      throw new Error('другая причина');
    });
    env.ctx.setNow(T0 + 3 * WAIT);
    await run(job);
    expect(env.ctx.logs).toMatchObject([failed, failed]);
  });

  it('участники одного потока не прочитались — записи других доведены', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
    env.seedStudents(leaving({ uuid: OTHER, streamId: OTHER_STREAM }));
    const read = env.students.findBegun;
    // Сбой — у первого по порядку: кончи он прогон, до второго бы не дошло
    env.students.findBegun = async (streamId) => {
      if (streamId === STREAM) throw new Error('SERVER_INTERNAL');
      return read(streamId);
    };

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    expect(stored(OTHER).status).toBe('abandoned');
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        meta: expect.objectContaining({ streamId: STREAM }),
      }),
    );
  });

  // Сбой одной записи или потока приходит тем же кодом, что молчание polis:
  // отличить нельзя, поэтому следующий прогон начинает с тех, кого не пробовал
  describe('сбой каждый раз в одном месте — следующий прогон начинает с других', () => {
    const THIRD = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const nextRun = (job: FinishPolisStepsJob, times = 1) => {
      env.ctx.setNow(T0 + WAIT * (1 + times));
      return run(job);
    };

    it('две записи падают всегда — третья доведена за три прогона', async () => {
      env.seedStudents(
        leaving(),
        leaving({ uuid: OTHER }),
        leaving({ uuid: THIRD }),
      );
      const job = newJob();
      env.polis.refuse('leaveParticipation', SILENT);
      await run(job);
      await nextRun(job, 1);
      env.polis.recover('leaveParticipation');
      env.polis.on('leaveParticipation', () => {
        // Первым в прогоне — тот, кого ещё не пробовали; дальше снова сбой
        env.polis.refuse('getPolis', SILENT);
      });

      expect(await nextRun(job, 2)).toEqual({ processed: 1, failed: 1 });
      expect(stored(THIRD).status).toBe('abandoned');
      expect(stored().begun?.action).toBe('drop');
      expect(stored(OTHER).begun?.action).toBe('drop');
    });

    it('полис не прочитан — попытка тоже отмечена', async () => {
      env.seedStudents(leaving(), leaving({ uuid: OTHER }));
      const job = newJob();
      env.polis.refuseOnce('getPolis', SILENT);
      expect(await run(job)).toEqual({ processed: 0, failed: 1 });

      env.polis.on('leaveParticipation', () => {
        env.polis.refuse('getPolis', SILENT);
      });
      await nextRun(job);

      expect(stored(OTHER).status).toBe('abandoned');
      expect(stored().begun?.action).toBe('drop');
    });

    it('участники потока молчат — следующий прогон начинает с другого потока', async () => {
      env.seedStreams(
        streamOf('active'),
        streamOf('active', { uuid: OTHER_STREAM }),
      );
      env.seedStudents(
        leaving(),
        leaving({ uuid: OTHER, streamId: OTHER_STREAM }),
      );
      const read = env.students.findBegun;
      env.students.findBegun = async (streamId) => {
        if (streamId === STREAM) throw new ServiceUnavailable('polis');
        return read(streamId);
      };
      const job = newJob();

      expect(await run(job)).toEqual({ processed: 0, failed: 1 });
      expect(await nextRun(job)).toEqual({ processed: 1, failed: 1 });
      expect(stored(OTHER).status).toBe('abandoned');
    });
  });

  it('потока записи нет — её пропустили, следующая доведена', async () => {
    env.seedStudents(
      leaving({ uuid: OTHER, streamId: OTHER_STREAM }),
      leaving(),
    );

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('abandoned');
  });

  it('polis лежит — прогон кончен, «начато» прежнее', async () => {
    env.polis.refuse('getPolis', SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun).toEqual(BEGUN);
  });

  it('записи из polis не прочитать — прогон не падает', async () => {
    env.students.findBegun = async () => {
      throw new ServiceUnavailable('polis');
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

  describe('действие висит дольше часа — ошибка в журнале одна', () => {
    const HOUR = 3_600_000;
    const stuck = () =>
      env.ctx.logs.filter(({ message }) => message.includes('висит'));

    beforeEach(() => {
      env.seedStreams(streamOf('active', { title: 'Fullstack JS' }));
    });

    it('polis молчит на шаге: ровно час — тихо, дольше — одна на все прогоны', async () => {
      env.polis.refuse('leaveParticipation', SILENT);
      const job = newJob();
      env.ctx.setNow(T0 + HOUR);
      await run(job);
      expect(env.ctx.logs).toEqual([]);

      for (const passed of [1, WAIT, HOUR]) {
        env.ctx.setNow(T0 + HOUR + passed);
        await run(job);
      }

      expect(stuck()).toMatchObject([
        {
          level: 'error',
          message:
            'Начатое действие не доводится: выход студента из потока «Fullstack JS» висит 1 ч',
          meta: { streamId: STREAM, studentId: STUDENT },
        },
      ]);
      expect(JSON.stringify(env.ctx.logs)).not.toContain(USER);
    });

    it('записи из polis не прочитать вовсе — сказано и тогда', async () => {
      env.students.findBegun = async () => {
        throw new ServiceUnavailable('polis');
      };
      env.ctx.setNow(T0 + 3 * HOUR);

      await run();

      expect(stuck()).toMatchObject([
        { level: 'error', message: expect.stringMatching(/ висит 3 ч$/) },
      ]);
    });

    it.each([
      ['довелось', undefined],
      ['снято отказом', PolisErrors.NOT_PARTICIPANT.make()],
    ])('%s в этом же прогоне — тихо', async (_, error) => {
      if (error) env.polis.refuse('leaveParticipation', error);
      env.ctx.setNow(T0 + 2 * HOUR);

      expect(await run()).toEqual({ processed: 1, failed: 0 });

      expect(stuck()).toEqual([]);
    });

    it('у другой записи и у следующего действия той же — своя ошибка', async () => {
      env.polis.refuse('leaveParticipation', SILENT);
      env.seedStudents(leaving(), leaving({ uuid: OTHER }));
      const job = newJob();
      env.ctx.setNow(T0 + 2 * HOUR);
      await run(job);
      expect(stuck().map(({ meta }) => meta?.studentId)).toEqual([
        STUDENT,
        OTHER,
      ]);

      env.seedStudents(leaving({ begun: { ...BEGUN, at: T0 + 1 } }));
      await run(job);
      expect(stuck()).toHaveLength(3);
    });

    it('потока записи нет — сказано без названия', async () => {
      env.seedStudents(leaving({ uuid: OTHER, streamId: OTHER_STREAM }));
      env.ctx.setNow(T0 + 2 * HOUR);

      await run();

      expect(stuck()).toMatchObject([
        {
          message:
            'Начатое действие не доводится: выход студента из потока висит 2 ч',
          meta: { streamId: OTHER_STREAM },
        },
      ]);
    });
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
