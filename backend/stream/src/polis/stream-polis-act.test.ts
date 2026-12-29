import { beforeEach, describe, expect, it } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import type { StreamState } from '@o-scl/domain/stream';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import type { StudentState } from '@o-scl/domain/stream/testing';
import { CoreErrors, type DomainError, type Result } from 'dmg-core';
import { ServiceUnavailable } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { ActivateStreamUc } from '../stream/uc/activate-stream.uc';
import { CompleteStreamUc } from '../stream/uc/complete-stream.uc';
import { CreateStreamUc } from '../stream/uc/create-stream.uc';
import {
  FUTURE_START,
  MENTOR_ID,
  MODULE,
  makeEnv,
  mentor,
  moderator,
  OTHER_ID,
  REQ,
  SCHOOL_POLIS,
  STEP_1,
  STREAM,
  state,
  T0,
} from '../stream/uc/stream-uc.fixture';
import { DerivedPolisIds } from './derived-polis-ids';
import type { StreamPolisError } from './stream-polis-act.types';

// Порядок записи действия с потоком (D-OS-28): полис прочитан → «начато» →
// шаги polis → школьная половина; что остаётся после отказа и молчания. Шаги
// и слова в них — `stream-polis-acts.test.ts` домена.

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
/** Отказ, которого установленный polis школы ещё не знает (ядро, D-181). */
const UNKNOWN = CoreErrors.SERVICE_REFUSED.make({
  service: 'polis',
  code: 'POLIS_NEW_RULE',
});
const FOREIGN = { code: 'POLIS_OWNER_APP_OTHER', kind: 'conflict' };
const foreign = FOREIGN as DomainError;
const LATER = T0 + 5_000;

let env: ReturnType<typeof makeEnv>;
const input = { streamId: STREAM };
const create = () =>
  new CreateStreamUc(env.deps, StreamModuleDef).handle(
    {
      title: 'Новый курс',
      description: 'Описание',
      moduleId: MODULE,
      startDate: FUTURE_START,
    },
    mentor,
    REQ,
  );
/** Отказы, общие запуску и завершению: их сужает один тест на оба действия. */
type Acted = Promise<Result<unknown, StreamPolisError>>;
const activate = (by = mentor) =>
  new ActivateStreamUc(env.deps, StreamModuleDef).handle(
    input,
    by,
    REQ,
  ) as Acted;
const complete = (by = mentor) =>
  new CompleteStreamUc(env.deps, StreamModuleDef).handle(
    input,
    by,
    REQ,
  ) as Acted;
const stored = () => env.streams.restoredOrThrow(STREAM).snapshot();
const published = () => env.ctx.published.map(({ name }) => name);

beforeEach(() => {
  env = makeEnv();
});

describe('создание потока и polis', () => {
  /** Единственный записанный поток, каким он стал. */
  const created = (): StreamState => {
    const last = env.streams.saved.at(-1);
    if (last === undefined) throw new Error('потока нет');
    return last;
  };

  it('к вызову polis поток и номер уже записаны, после — подтверждён', async () => {
    let before: unknown;
    env.polis.on('foundPolis', () => {
      const { begun, number } = created();
      before = { begun, number, issued: env.numerators.saved.at(-1) };
      expect(published()).toEqual([]);
    });

    const { streamId } = expectOk(await create());

    expect(before).toMatchObject({
      begun: { action: 'create', at: T0, by: MENTOR_ID },
      number: 10,
      issued: { lastNumber: 10 },
    });
    expect(created().begun).toBeUndefined();
    expect(created().uuid).toBe(streamId);
    expect(published()).toEqual(['stream.stream.created']);
  });

  it('polis получает полис, проект и открытый набор — под именем с номером', async () => {
    const { streamId } = expectOk(await create());

    expect(env.polis.written()).toEqual([
      'foundPolis',
      'createProject',
      'openEnrollment',
    ]);
    const { polisId, projectId } = new DerivedPolisIds(SCHOOL_POLIS, streamId);
    const name = 'u7-school/JS - 10';
    const inputs = [
      ...env.polis.facade.received,
      ...env.polis.projects.received,
    ]
      .filter(({ def }) => ['foundPolis', 'createProject'].includes(def.name))
      .map((it) => it.input);
    expect(inputs).toMatchObject([
      { polisId, parentId: SCHOOL_POLIS, name },
      { projectId, polisId: SCHOOL_POLIS, ownPolisId: polisId, name },
    ]);
  });

  const nothing = () => {
    expect(env.streams.saved).toEqual([]);
    expect(env.numerators.saved).toEqual([]);
    expect(env.polis.written()).toEqual([]);
  };

  it('polis лежит до нажатия — «недоступно», номер не потрачен', async () => {
    env.polis.refuse('getPolis', SILENT);

    expectErr(await create(), 'SERVICE_UNAVAILABLE');
    nothing();
  });

  it('ментор не организатор школы — отказ до «начато», номер не потрачен', async () => {
    env.polis.organizers = [OTHER_ID];

    expectErr(await create(), 'STREAM_NOT_ORGANIZER');
    nothing();
  });

  it('отказ на решающем шаге — причина человеку, потока нет, название свободно', async () => {
    env.polis.refuse('foundPolis', PolisErrors.CLOSED.make());

    // Закрыта школа, а не поток: его ещё нет
    expect(expectErr(await create(), 'POLIS_CLOSED').label).toBe(
      'Поток не создать: школа закрыта для новых потоков',
    );
    expect(await env.streams.marks()).toEqual([]);
    expect(published()).toEqual([]);
    env.polis.recover('foundPolis');
    expectOk(await create());
  });

  it('отказ после решающего — сбой в журнал, поток ждёт разбора', async () => {
    env.polis.refuse('createProject', PolisErrors.CLOSED.make());

    expectErr(await create(), 'STREAM_POLIS_SILENT');
    expect(created().begun).toMatchObject({ action: 'create' });
    expect(created().begun?.refused).toBeUndefined();
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        message: 'polis отказал действию: createProject — POLIS_CLOSED',
      }),
    );
  });

  it.each([
    ['замолчал на foundPolis', 'foundPolis', SILENT],
    ['замолчал на createProject', 'createProject', SILENT],
    ['замолчал на openEnrollment', 'openEnrollment', SILENT],
    ['незнакомо отказал на решающем шаге', 'foundPolis', UNKNOWN],
    ['незнакомо отказал после решающего', 'createProject', UNKNOWN],
  ])('polis %s — потока не видно, он ждёт разбора', async (_, step, error) => {
    env.polis.refuse(step, error);

    expectErr(await create(), 'STREAM_POLIS_SILENT');
    expect(await env.streams.findAll()).toEqual([]);
    expect(await env.streams.findBegun()).toHaveLength(1);
    expect(published()).toEqual([]);
  });

  it.each([
    ['принял', undefined],
    ['замолчал', SILENT],
  ])(
    'разбор создал поток раньше, а нажавшему polis %s — успех, записи и событий нет',
    async (_, error) => {
      if (error) env.polis.refuse('openEnrollment', error);
      env.polis.on('openEnrollment', () => {
        const { begun: _, version, ...row } = created();
        env.streams.seed({ ...row, version: version + 1 });
      });

      const { streamId } = expectOk(await create());
      expect(env.streams.restoredOrThrow(streamId).version).toBe(2);
      expect(published()).toEqual([]);
      expect(env.ctx.logs).toEqual([]);
    },
  );

  it('разбор убрал поток: polis повтору отказал — не успех', async () => {
    env.polis.on('openEnrollment', () => {
      env.streams.marks = async () => [];
    });

    expectErr(await create(), 'STREAM_POLIS_SILENT');
  });

  it('завершающая запись не сошлась — «доделаем сами»: в polis поток есть', async () => {
    env.polis.on('openEnrollment', () => {
      const { version, ...row } = created();
      env.streams.seed({ ...row, version: version + 1 });
    });

    expectErr(await create(), 'STREAM_POLIS_SILENT');
    expect(await env.streams.findBegun()).toHaveLength(1);
  });
});

describe('запуск потока и дело «Запустить поток»', () => {
  const tasks = () =>
    env.polis.projects.received
      .filter(({ def }) => def.name === 'closeAppTask')
      .map(({ input }) => input);

  it('решено последним шагом, под обеими очередями', async () => {
    env.streams.seed(state('enrollment'));

    expectOk(await activate());

    const steps = env.polis.projects.received.map(({ def }) => def.name);
    expect(steps.at(-1)).toBe('closeAppTask');
    expect(tasks()).toEqual([
      { kind: STREAM_TASK_KINDS.startDue, key: STREAM, outcome: 'done' },
    ]);
    expect(env.deps.taskTurns.taken).toEqual(['tasks', 'study.lesson']);
  });

  it('запуск раньше дня старта — дела не было, закрывать нечего', async () => {
    env.streams.seed(state('enrollment', { startDate: FUTURE_START }));

    expectOk(await activate());

    expect(tasks()).toEqual([]);
  });

  it('polis замолчал на нём — «доделаем сами»: поток ещё начат', async () => {
    env.streams.seed(state('enrollment'));
    env.polis.refuse('closeAppTask', SILENT);

    expectErr(await activate(), 'STREAM_POLIS_SILENT');
    expect(stored().begun).toMatchObject({ action: 'activate' });
  });
});

describe.each([
  ['запуск', activate, 'enrollment', 'active', 'closeEnrollment', 'activate'],
  [
    'завершение',
    complete,
    'active',
    'completed',
    'completeProject',
    'complete',
  ],
] as const)('%s потока и polis', (_, act, from, to, step, action) => {
  /** День старта впереди: дела «Запустить поток» ещё нет. */
  beforeEach(() => env.streams.seed(state(from, { startDate: FUTURE_START })));

  it('к вызову polis «начато» уже записано, момент — нажатия; после — снято', async () => {
    let begun: unknown;
    env.polis
      .on('getPolis', () => env.ctx.setNow(LATER))
      .on(step, () => {
        begun = { ...stored().begun, status: stored().status };
      });

    expectOk(await act());

    const by = MENTOR_ID;
    expect(begun).toEqual({
      action,
      at: T0,
      calledAt: LATER,
      by,
      status: from,
    });
    expect(stored()).toMatchObject({ status: to, updatedAt: T0 });
    expect(stored().begun).toBeUndefined();
    expect(published()).toHaveLength(1);
    expect(env.polis.written()).toEqual([step]);
  });

  it('модератор сначала входит организатором', async () => {
    expectOk(await act(moderator));

    expect(env.polis.written()).toEqual(['enterPolis', step]);
  });

  it('polis лежит до нажатия — «недоступно», ничего не начато', async () => {
    env.polis.refuse('getPolis', SILENT);

    expectErr(await act(), 'SERVICE_UNAVAILABLE');
    expect(env.streams.saved).toEqual([]);
  });

  it.each(['enterPolis', step])(
    'отказ на %s — причина человеку, поток прежний',
    async (refused) => {
      env.polis.refuse(refused, PolisErrors.CLOSED.make());

      expectErr(await act(moderator), 'POLIS_CLOSED');
      expect(stored()).toMatchObject({ status: from });
      expect(stored().begun).toBeUndefined();
      expect(published()).toEqual([]);
    },
  );

  it('отказ, которого школа не ждёт, — сбой: в журнал, «начато» снято', async () => {
    env.polis.refuse(step, foreign);

    expectErr(await act(), 'SERVER_INTERNAL');
    expect(stored().begun).toBeUndefined();
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        meta: expect.objectContaining({ streamId: STREAM, error: foreign }),
      }),
    );
  });

  it.each([
    ['замолчал', SILENT],
    ['отказал незнакомо: решит разбор', UNKNOWN],
  ])(
    'polis %s — «начато» ждёт разбора, поток прежний, события нет',
    async (_, error) => {
      env.polis.refuse(step, error);

      expectErr(await act(), 'STREAM_POLIS_SILENT');
      expect(stored()).toMatchObject({ status: from, begun: { action } });
      expect(published()).toEqual([]);
    },
  );

  describe('пока polis отвечал, поток записал другой', () => {
    const CLOSED = PolisErrors.CLOSED.make();
    const moment = action === 'activate' ? 'launchedAt' : 'completedAt';
    /** Что лежит в базе к ответу polis. */
    const meanwhile = (row: Partial<StreamState>) =>
      env.polis.on(step, () => {
        const { begun: _, version, ...prior } = stored();
        env.streams.seed({ ...prior, version: version + 1, ...row });
      });

    it.each([
      ['принял', undefined],
      ['отказал', CLOSED],
      ['замолчал', SILENT],
    ])(
      'разбор довёл то же действие, а нажавшему polis %s — успех без записи, событий и предупреждения',
      async (_, error) => {
        if (error) env.polis.refuse(step, error);
        meanwhile({ status: to, [moment]: T0 });

        expectOk(await act());
        // «Начато» и время вызова — две версии, разбор — третья
        expect(stored().version).toBe(3);
        expect(published()).toEqual([]);
        expect(env.ctx.logs).toEqual([]);
      },
    );

    it.each([
      ['снял его', {}],
      ['снял, и сделано уже другое нажатие', { status: to, [moment]: LATER }],
    ])('разбор %s — не успех', async (_, row) => {
      meanwhile(row);

      expectErr(await act(), 'STREAM_POLIS_SILENT');
    });

    it('чем кончилось, не прочитать: polis молчит — «доделаем сами»', async () => {
      env.polis.refuse(step, SILENT).on(step, () => {
        const { begun: _, version, ...row } = stored();
        env.streams.seed({ ...row, version: version + 1 });
        env.streams.findById = async () => {
          throw new ServiceUnavailable('polis');
        };
      });

      expectErr(await act(), 'STREAM_POLIS_SILENT');
    });

    it('разбор ещё пробует или привязали тему — «доделаем сами», «начато» цело', async () => {
      env.polis.on(step, () => {
        const { version, ...row } = stored();
        env.streams.seed({ ...row, version: version + 1 });
        // Читать поток — снова ждать polis, а ответ уже ясен
        env.streams.findById = async () => {
          throw new Error('polis спрошен');
        };
      });

      expectErr(await act(), 'STREAM_POLIS_SILENT');
      expect(stored()).toMatchObject({ status: from, begun: { action } });
      expect(env.ctx.logs).toMatchObject([
        { level: 'warn', meta: { streamId: STREAM } },
      ]);
    });
  });
});

describe('завершение потока: отказы проекта', () => {
  it('внутри открытые дела — причина человеку', async () => {
    env.streams.seed(state('active'));
    const error = { ...foreign, code: ProjectErrors.INSIDE_OPEN.code };
    env.polis.refuse('completeProject', error);

    expectErr(await complete(), 'PROJECT_INSIDE_OPEN');
  });
});

describe('запуск потока: студенты', () => {
  const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const enrolled: StudentState = {
    uuid: STUDENT,
    streamId: STREAM,
    userId: OTHER_ID,
    enrolledAt: T0,
    status: 'enrolled',
    currentStepId: STEP_1,
    steps: [],
    createdAt: T0,
    updatedAt: T0,
    version: 0,
  };
  beforeEach(() => {
    env.streams.seed(state('enrollment'));
    env.students.seed(enrolled);
    env.students.findByStream = async () => [
      env.students.restoredOrThrow(STUDENT),
    ];
  });

  it('начинают учёбу моментом нажатия и записаны раньше потока', async () => {
    env.polis.on('closeEnrollment', () => env.ctx.setNow(LATER));

    expectOk(await activate());

    const student = env.students.restoredOrThrow(STUDENT).snapshot();
    expect(student).toMatchObject({
      status: 'active',
      steps: [{ stepId: STEP_1, issuedAt: T0 }],
    });
    const writes = env.ctx.oplog.records.at(-1)?.writes ?? [];
    expect(writes.map(({ aggregate }) => aggregate)).toEqual([
      'student',
      'stream',
    ]);
  });

  it('polis замолчал — студенты не начали', async () => {
    env.polis.refuse('closeEnrollment', SILENT);

    expectErr(await activate(), 'STREAM_POLIS_SILENT');
    expect(env.students.saved).toEqual([]);
  });
});
