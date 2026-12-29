import { beforeEach, describe, expect, it } from 'bun:test';
import {
  GetModuleTitleUcDef,
  ModuleErrors,
} from '@o-scl/domain/course/contract';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import type { StreamState } from '@o-scl/domain/stream';
import {
  FinishPolisStepsJobDef,
  StreamErrors,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { ServiceUnavailable, Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  BEGUN,
  MENTOR_ID,
  MODULE,
  makeEnv,
  OTHER_ID,
  OTHER_STREAM,
  SCHOOL_POLIS,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  withStep,
} from '../uc/student-uc.fixture';
import { FinishPolisStepsJob } from './finish-polis-steps.job';

// Разбор начатых действий с потоком. Очередь попыток, журнал и порог 60 секунд
// у них общие со студентами — `finish-polis-steps.job.test.ts`.

const WAIT = 60_000;
const SECOND = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
/** Отказ, которого установленный polis школы ещё не знает (ядро, D-181). */
const UNKNOWN = CoreErrors.SERVICE_REFUSED.make({
  service: 'polis',
  code: 'POLIS_NEW_RULE',
});
/** «Полиса нет» с полями, которых школа не знает: код polis — внутри. */
const ABSENT = CoreErrors.SERVICE_REFUSED.make({
  service: 'polis',
  code: PolisErrors.NOT_FOUND.code,
});
const INTERNAL = CoreErrors.SERVER_INTERNAL.make();
const CLOSED = PolisErrors.CLOSED.make();
const { polisId } = new DerivedPolisIds(SCHOOL_POLIS, STREAM);

type Action = 'create' | 'activate' | 'complete';
const FROM = {
  create: 'enrollment',
  activate: 'enrollment',
  complete: 'active',
} as const;
const begun = (action: Action, extra: Partial<StreamState> = {}) =>
  streamOf(FROM[action], {
    begun: { action, at: T0, by: MENTOR_ID, calledAt: T0 },
    ...extra,
  });

let env: ReturnType<typeof makeEnv>;
const newJob = () => new FinishPolisStepsJob(env.deps, StreamModuleDef);
const run = async (job = newJob()) =>
  expectOk(await job.handle(Trace.forJob(FinishPolisStepsJobDef)));
const stored = (uuid = STREAM) => env.streams.restoredOrThrow(uuid).snapshot();
const published = () => env.ctx.published.map(({ name }) => name);

beforeEach(() => {
  env = makeEnv(T0 + WAIT);
  env.polis.organizers = [MENTOR_ID];
});

describe('разбор потока', () => {
  it('60 секунд не прошло — операция ещё может ждать polis: не трогает', async () => {
    env.seedStreams(begun('activate'));
    env.ctx.setNow(T0 + WAIT - 1);

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(env.polis.written()).toEqual([]);
    expect(stored().begun?.calledAt).toBe(T0);
  });

  it.each([
    [
      'create',
      { status: 'enrollment' },
      ['foundPolis', 'createProject', 'openEnrollment'],
      'created',
    ],
    [
      'activate',
      { status: 'active', launchedAt: T0, launchedBy: MENTOR_ID },
      ['closeEnrollment', 'closeAppTask'],
      'launched',
    ],
    [
      'complete',
      { status: 'completed', completedAt: T0, completedBy: MENTOR_ID },
      ['completeProject'],
      'completed',
    ],
  ] as const)(
    '%s: polis принял — завершено моментом и автором нажатия, событие ушло',
    async (action, to, steps, event) => {
      env.seedStreams(begun(action));

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored()).toMatchObject(to);
      expect(stored().begun).toBeUndefined();
      expect(env.polis.written()).toEqual([...steps]);
      expect(published()).toEqual([`stream.stream.${event}`]);
    },
  );

  it('создание: полис назван по модулю и номеру, id — из потока', async () => {
    env.seedStreams(begun('create', { number: 10 }));

    await run();

    const founded = env.polis.facade.received.find(
      ({ def }) => def.name === 'foundPolis',
    );
    expect(founded?.input).toMatchObject({
      polisId,
      name: 'u7-school/JS - 10',
      leaderId: MENTOR_ID,
    });
  });

  it('завершение довели через неделю — срок темы от нажатия', async () => {
    const topic = { handle: '-1001234567890:42' };
    env.seedStreams(begun('complete', { topic }));
    await run();
    const { removeAt } = stored().topic ?? {};
    env.seedStreams(begun('complete', { topic }));
    env.ctx.setNow(T0 + 7 * 24 * 3_600_000);

    await run();

    expect(removeAt).toBeNumber();
    expect(stored().topic?.removeAt).toBe(removeAt);
  });

  it('первого студента успели записать до сбоя — запущены и остальные', async () => {
    const second = studentState('enrolled', { uuid: SECOND, userId: OTHER_ID });
    env.seedStreams(begun('activate'));
    env.seedStudents(studentState('enrolled'), second);
    await run();
    // Сбой посреди записи: поток и второй студент остались прежними
    env.seedStreams(begun('activate'));
    env.seedStudents(second);
    env.ctx.setNow(T0 + WAIT);
    const before = env.students.saved.length;

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(env.students.saved.slice(before)).toMatchObject([
      { uuid: SECOND, status: 'active', activeSince: T0 },
    ]);
    expect(stored().status).toBe('active');
  });

  it('в первый раз записалось, ответ потерян — «уже так»: завершено', async () => {
    env.seedStreams(begun('activate'));
    env.polis.refuse('closeEnrollment', PolisErrors.ENROLLMENT_CLOSED.make());

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('active');
  });

  describe('polis отказал повтору — прошёл ли первый вызов, говорит полис', () => {
    it.each([
      ['набор закрыт', CLOSED],
      ['набор закрыт, а отказ незнаком', UNKNOWN],
    ])('%s — запуск состоялся', async (_, error) => {
      env.seedStreams(begun('activate'));
      env.polis.refuse('closeEnrollment', error);
      env.polis.state = { enrollmentOpen: false };

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored().status).toBe('active');
      expect(published()).toEqual(['stream.stream.launched']);
    });

    it('полис нового потока есть — остальные шаги досланы', async () => {
      env.seedStreams(begun('create'));
      env.polis.refuse('foundPolis', CLOSED);

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(env.polis.written()).toEqual([
        'foundPolis',
        'createProject',
        'openEnrollment',
      ]);
      expect(published()).toEqual(['stream.stream.created']);
    });

    it.each([
      [
        'отказы знакомы',
        CLOSED,
        PolisErrors.NOT_FOUND.make({ polisId }),
        'Поток не создать: школа закрыта для новых потоков',
      ],
      ['отказ незнаком, «полиса нет» — тоже', UNKNOWN, ABSENT, UNKNOWN.label],
    ])(
      'полиса нового потока нет (%s) — поток убран, нажавшему — событие',
      async (_, refusal, absent, reason) => {
        env.seedStreams(begun('create', { title: 'Fullstack JS' }));
        env.polis.refuse('foundPolis', refusal);
        env.polis.refuse('getPolis', absent);

        expect(await run()).toEqual({ processed: 1, failed: 0 });
        expect(await env.streams.marks()).toEqual([]);
        expect(env.ctx.published).toMatchObject([
          {
            name: 'stream.stream.actionCancelled',
            payload: {
              streamId: STREAM,
              streamTitle: 'Fullstack JS',
              by: MENTOR_ID,
              action: 'create',
              reason,
            },
          },
        ]);
      },
    );

    it('завершение не записано — снято: причина та, что объяснит человеку', async () => {
      env.seedStreams(begun('complete'));
      const refusal = { ...CLOSED, ...ProjectErrors.INSIDE_OPEN };
      env.polis.refuse('completeProject', {
        ...CLOSED,
        code: refusal.code,
        label: refusal.label,
      });

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(stored()).toMatchObject({ status: 'active' });
      expect(stored().begun).toBeUndefined();
      expect(env.ctx.published).toMatchObject([
        { payload: { reason: ProjectErrors.INSIDE_OPEN.label } },
      ]);
    });

    it('отказ, которого школа не ждала, — человеку «сбой», в журнал — код', async () => {
      env.seedStreams(begun('activate'));
      env.polis.refuse('closeEnrollment', {
        ...CLOSED,
        code: 'POLIS_OWNER_APP_OTHER',
        label: 'Полис ведёт другое приложение',
      });

      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(env.ctx.published).toMatchObject([
        { payload: { reason: 'Сбой на нашей стороне' } },
      ]);
      expect(env.ctx.logs).toContainEqual(
        expect.objectContaining({
          level: 'warn',
          meta: expect.objectContaining({
            streamId: STREAM,
            step: 'closeEnrollment',
            code: 'POLIS_OWNER_APP_OTHER',
          }),
        }),
      );
    });

    it('полис не прочитать — ждёт: снять нечем подтвердить', async () => {
      env.seedStreams(begun('activate'));
      env.polis.refuse('closeEnrollment', CLOSED);
      env.polis.on('closeEnrollment', () => {
        env.polis.refuse('getPolis', SILENT);
      });

      expect(await run()).toEqual({ processed: 0, failed: 1 });
      expect(stored().begun?.action).toBe('activate');
    });
  });

  it.each([
    ['проект не принят', CLOSED],
    ['отказ проекту незнаком', UNKNOWN],
  ])(
    'полис есть, а %s — поток ждёт: действие уже состоялось',
    async (_, error) => {
      env.seedStreams(begun('create'));
      env.polis.refuse('createProject', error);

      expect(await run()).toEqual({ processed: 0, failed: 1 });
      // Снимать нечего — и полис не спрошен, и шаг второй раз не послан
      expect(env.polis.written()).toEqual(['foundPolis', 'createProject']);
      expect(stored().begun).toMatchObject({ action: 'create' });
      expect(published()).toEqual([]);
    },
  );

  describe('polis отказывает без конца — ошибка одна на отказ, попытки идут', () => {
    const { NOT_FOUND } = PolisErrors;
    /** Прогоны одного процесса, каждый через `WAIT`. */
    const runs = async (job: FinishPolisStepsJob, count: number) => {
      for (let i = 0; i < count; i++) {
        env.ctx.setNow(env.ctx.app.clock() + WAIT);
        expect(await run(job)).toEqual({ processed: 0, failed: 1 });
      }
    };
    const said = () =>
      env.ctx.logs.map(({ level, meta }) => [level, meta?.step, meta?.code]);

    it('решающий шаг записан: поток ждёт, а другой код — новая причина', async () => {
      env.seedStreams(begun('create'));
      env.polis.refuse('createProject', CLOSED);
      const job = newJob();

      await runs(job, 3);
      expect(env.ctx.logs).toMatchObject([
        { level: 'error', meta: { streamId: STREAM, code: CLOSED.code } },
      ]);
      expect(env.polis.written()).toHaveLength(6);
      expect(stored().begun?.action).toBe('create');

      env.polis.refuse('createProject', NOT_FOUND.make({ polisId }));
      await runs(job, 2);
      env.polis.refuse('createProject', CLOSED);
      await runs(job, 1);
      expect(said()).toEqual([
        ['error', 'createProject', CLOSED.code],
        ['error', 'createProject', NOT_FOUND.code],
      ]);
    });

    it('первый вызов прошёл, а досылка нет — и отказ повтору назван один раз', async () => {
      env.seedStreams(begun('create'));
      env.polis.refuse('foundPolis', CLOSED).refuse('createProject', CLOSED);

      await runs(newJob(), 3);
      expect(said()).toEqual([
        ['warn', 'foundPolis', CLOSED.code],
        ['error', 'createProject', CLOSED.code],
      ]);
    });

    it('у другого потока и у следующего действия — своя ошибка', async () => {
      env.polis.refuse('createProject', CLOSED);
      const job = newJob();
      env.seedStreams(begun('create'), begun('create', { uuid: SECOND }));
      await run(job);
      expect(env.ctx.logs.map(({ meta }) => meta?.streamId)).toEqual([
        STREAM,
        SECOND,
      ]);

      const { begun: first } = begun('create');
      if (first === undefined) throw new Error('не начато');
      env.seedStreams(begun('create', { begun: { ...first, at: T0 + 1 } }));
      await run(job);
      expect(env.ctx.logs).toHaveLength(3);
    });
  });

  it('снова молчит — ждёт ещё 60 секунд от этого вызова, прогон кончен', async () => {
    env.seedStreams(begun('activate'), begun('activate', { uuid: SECOND }));
    env.polis.refuse('closeEnrollment', SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun?.calledAt).toBe(T0 + WAIT);
    expect(stored(SECOND).begun?.calledAt).toBe(T0);
  });

  it('шаг столкнулся с чужим — не отказ: поток ждёт, а не снят', async () => {
    env.seedStreams(begun('activate'));
    const conflict = { aggregate: 'polis', uuid: STREAM };
    env.polis.refuseOnce(
      'closeEnrollment',
      CoreErrors.VERSION_CONFLICT.make(conflict),
    );
    const job = newJob();

    expect(await run(job)).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun?.action).toBe('activate');

    env.ctx.setNow(T0 + 2 * WAIT);
    expect(await run(job)).toEqual({ processed: 1, failed: 0 });
    expect(stored().status).toBe('active');
  });

  it('шаг сорвался — поток ждёт, следующий доведён', async () => {
    env.seedStreams(begun('activate'), begun('activate', { uuid: SECOND }));
    env.polis.refuseOnce('getPolis', INTERNAL);

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    expect(stored().begun?.action).toBe('activate');
    expect(stored(SECOND).status).toBe('active');
  });

  it('пока читал polis, поток довела операция — не трогает', async () => {
    env.seedStreams(begun('activate'));
    env.polis.on('getPolis', () => {
      env.seedStreams(streamOf('active', { version: 2 }));
    });

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(env.polis.written()).toEqual([]);
    expect(stored().version).toBe(2);
  });

  it('школьная половина не записалась — ошибка с id, следующий доведён', async () => {
    env.seedStreams(begun('activate'), begun('activate', { uuid: SECOND }));
    env.streams.failOn(STREAM);

    expect(await run()).toEqual({ processed: 1, failed: 1 });
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        meta: expect.objectContaining({ streamId: STREAM }),
      }),
    );
  });

  it('поток меняется каждый раз, пока отвечает polis, — журнал винит школу, один раз', async () => {
    env.seedStreams(begun('activate'));
    env.polis.on('closeEnrollment', () => {
      const { version, ...row } = stored();
      env.seedStreams({ ...row, version: version + 1 });
    });
    const job = newJob();

    for (let i = 1; i <= 3; i++) {
      env.ctx.setNow(T0 + i * WAIT);
      expect(await run(job)).toEqual({ processed: 0, failed: 1 });
    }
    expect(stored().begun?.action).toBe('activate');
    const { code } = StreamErrors.POLIS_PENDING;
    expect(env.ctx.logs).toMatchObject([
      {
        level: 'warn',
        message: `Действие потока записано в polis, а школа свою половину не записала: ${code}`,
        meta: { streamId: STREAM, code },
      },
    ]);

    // Другая причина — новость, хотя прежняя уже названа
    env.polis.on('closeEnrollment', () => {
      env.students.findByStream = async () => {
        throw new ServiceUnavailable('polis');
      };
    });
    env.ctx.setNow(T0 + 4 * WAIT);
    expect(await run(job)).toEqual({ processed: 0, failed: 1 });
    expect(env.ctx.logs.map(({ meta }) => meta?.code)).toEqual([
      code,
      SILENT.code,
    ]);
  });

  it('модуль нового потока не прочитать — и это в журнале отказ школы', async () => {
    env.seedStreams(begun('create'));
    env.course.answer(
      GetModuleTitleUcDef,
      () => ModuleErrors.NOT_FOUND.err({ moduleId: MODULE }) as never,
    );

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(env.polis.written()).toEqual([]);
    const { code } = ModuleErrors.NOT_FOUND;
    expect(env.ctx.logs).toMatchObject([
      {
        level: 'error',
        message: `школа отказала начатому действию: getModuleTitle — ${code}`,
        meta: { streamId: STREAM, code },
      },
    ]);
  });

  it('polis молчит дольше часа — в журнале одна ошибка: действие, поток, сколько висит', async () => {
    env.seedStreams(begun('activate', { title: 'Fullstack JS' }));
    env.polis.refuse('closeEnrollment', SILENT);
    const job = newJob();
    env.ctx.setNow(T0 + 3_600_000);
    await run(job);
    expect(env.ctx.logs).toEqual([]);

    for (let i = 1; i <= 3; i++) {
      env.ctx.setNow(T0 + 3_600_000 + i * WAIT);
      await run(job);
    }

    expect(env.ctx.logs).toMatchObject([
      {
        level: 'error',
        message:
          'Начатое действие не доводится: запуск потока «Fullstack JS» висит 1 ч',
        meta: { streamId: STREAM },
      },
    ]);
    expect(JSON.stringify(env.ctx.logs)).not.toContain(MENTOR_ID);
  });

  it('потоки не прочитать: polis лежит — прогон не падает', async () => {
    env.seedStreams(begun('activate'));
    env.streams.findBegun = async () => {
      throw new ServiceUnavailable('polis');
    };

    expect(await run()).toEqual({ processed: 0, failed: 1 });
  });
});

describe('потоки и студенты в одном прогоне', () => {
  const leaving = () => withStep({ streamId: OTHER_STREAM, begun: BEGUN });

  beforeEach(() => {
    env.seedStreams(
      begun('activate'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(leaving());
  });

  it('сначала потоки', async () => {
    expect(await run()).toEqual({ processed: 2, failed: 0 });
    expect(env.polis.written()).toEqual([
      'closeEnrollment',
      'closeAppTask',
      'leaveParticipation',
    ]);
  });

  it('поток каждый раз кончает прогон — студентов он не держит', async () => {
    env.polis.refuse('closeEnrollment', SILENT);
    const job = newJob();
    expect(await run(job)).toEqual({ processed: 0, failed: 1 });

    env.ctx.setNow(T0 + 2 * WAIT);
    expect(await run(job)).toEqual({ processed: 1, failed: 1 });
    expect(env.students.restoredOrThrow(STUDENT).view().status).toBe(
      'abandoned',
    );
  });

  it('студент каждый раз кончает прогон — потоков он не держит', async () => {
    env.polis.refuseOnce('closeEnrollment', SILENT);
    env.polis.refuse('leaveParticipation', SILENT);
    const job = newJob();
    expect(await run(job)).toEqual({ processed: 0, failed: 1 });

    env.ctx.setNow(T0 + 2 * WAIT);
    expect(await run(job)).toEqual({ processed: 0, failed: 1 });
    expect(stored().begun?.action).toBe('activate');

    env.ctx.setNow(T0 + 3 * WAIT);
    expect(await run(job)).toEqual({ processed: 1, failed: 1 });
    expect(stored().status).toBe('active');
  });
});
