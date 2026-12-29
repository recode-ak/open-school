import { beforeEach, describe, expect, it } from 'bun:test';
import { AsyncResource } from 'node:async_hooks';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import {
  FinishPolisStepsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import type { StudentState } from '@o-scl/domain/stream/testing';
import { CoreErrors } from 'dmg-core';
import { ServiceUnavailable, Trace } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { ActivateStreamUc } from '../stream/uc/activate-stream.uc';
import { CompleteStreamUc } from '../stream/uc/complete-stream.uc';
import {
  makeEnv,
  mentor,
  REQ,
  STREAM,
  state,
  T0,
} from '../stream/uc/stream-uc.fixture';
import { FinishPolisStepsJob } from '../student/job/finish-polis-steps.job';
import { H1, PROGRAM } from './study-program.fixture';

// Учёба в polis при запуске потока (п25): цели и уроки всем записанным разом.

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const WAIT = 60_000;
const [FIRST, SECOND, LATE] = [testUuid(901), testUuid(902), testUuid(903)];
const PEOPLE = {
  [FIRST]: testUuid(911),
  [SECOND]: testUuid(912),
  [LATE]: testUuid(913),
};

let env: ReturnType<typeof makeEnv>;
const enrolled = (uuid: string, enrolledAt: number): StudentState => ({
  uuid,
  streamId: STREAM,
  userId: PEOPLE[uuid] ?? '',
  enrolledAt,
  status: 'enrolled',
  currentStepId: H1,
  steps: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
});
const activate = () =>
  new ActivateStreamUc(env.deps, StreamModuleDef).handle(
    { streamId: STREAM },
    mentor,
    REQ,
  );
const finish = async () => {
  env.ctx.setNow(env.ctx.app.clock() + WAIT);
  const job = new FinishPolisStepsJob(env.deps, StreamModuleDef);
  return expectOk(await job.handle(Trace.forJob(FinishPolisStepsJobDef)));
};
const stored = () => env.streams.restoredOrThrow(STREAM).snapshot();
const student = (uuid: string) => env.students.restoredOrThrow(uuid).snapshot();
const goals = () => env.polis.study.goals();
const lessons = () => env.polis.study.tasks('study.lesson');
const ALL = [
  'Айгерим — учёба: open',
  '  Сайт-визитка: open',
  'Айгерим — учёба (2): open',
  '  Сайт-визитка: open',
];

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('enrollment', { contentSnapshot: PROGRAM }));
  // Записи лежат не по порядку: имя без номера — записавшемуся раньше
  env.students.seed(enrolled(SECOND, T0 - 1), enrolled(FIRST, T0 - 2));
  env.students.findByStream = async () =>
    [SECOND, FIRST].map((id) => env.students.restoredOrThrow(id));
});

describe('запуск потока и учёба', () => {
  it('набор закрыт, затем каждому — цель, проект и урок; тёзке — номер', async () => {
    expectOk(await activate());

    expect(env.polis.written()[0]).toBe('closeEnrollment');
    expect(goals()).toEqual(ALL);
    expect(lessons()).toHaveLength(2);
    for (const uuid of [FIRST, SECOND]) {
      expect(student(uuid)).toMatchObject({ status: 'active' });
      expect(student(uuid).goals).toHaveLength(1);
      expect(student(uuid).lesson).toBeDefined();
    }
    expect(stored().begun).toBeUndefined();
  });

  it('двое «Без имени» — тоже с номером', async () => {
    for (const id of Object.values(PEOPLE)) env.people.names.set(id, undefined);

    expectOk(await activate());

    expect(goals().filter((it) => !it.startsWith(' '))).toEqual([
      'Без имени — учёба: open',
      'Без имени — учёба (2): open',
    ]);
  });

  it('имён не получили — «недоступно», ничего не начато', async () => {
    env.people.isSilent = true;

    expectErr(await activate(), 'SERVICE_UNAVAILABLE');
    expect(env.streams.saved).toEqual([]);
    expect(env.polis.written()).toEqual([]);
  });

  it.each([
    'closeEnrollment',
    'createProject',
    'addGoal',
    'startGoal',
    'openAppTask',
  ])('polis замолчал на %s — разбор доводит без вторых целей', async (name) => {
    env.polis.refuse(name, SILENT);
    expectErr(await activate(), 'STREAM_POLIS_SILENT');
    expect(student(FIRST).status).toBe('enrolled');

    env.polis.recover(name);
    expect(await finish()).toEqual({ processed: 1, failed: 0 });
    expect(goals()).toEqual(ALL);
    expect(lessons()).toHaveLength(2);
    expect(student(SECOND)).toMatchObject({ status: 'active' });
    expect(student(SECOND).goals).toHaveLength(1);
  });

  it('учёбу одного polis не принял — остальные и поток идут дальше', async () => {
    env.polis.refuseOnce(
      'addGoal',
      ProjectErrors.MANAGER_NOT_MEMBER.make({ managerId: testUuid(1) }),
    );

    expectOk(await activate());

    expect(stored().status).toBe('active');
    expect(lessons()).toHaveLength(1);
    expect(student(FIRST)).toMatchObject({ status: 'active' });
    expect(student(FIRST).lesson).toBeUndefined();
    expect(student(SECOND).lesson).toBeDefined();
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        meta: expect.objectContaining({ studentId: FIRST }),
      }),
    );
  });

  it('записался, пока закрывали набор, а имени нет — «доделаем сами»', async () => {
    env.polis.on('getPolis', () => {
      env.students.seed(enrolled(LATE, T0));
    });
    const early = env.students.findByStream;
    let reads = 0;
    env.students.findByStream = async (id) => {
      reads += 1;
      if (reads === 1) return early(id);
      env.people.isSilent = true;
      return [...(await early(id)), env.students.restoredOrThrow(LATE)];
    };

    expectErr(await activate(), 'STREAM_POLIS_SILENT');
    expect(stored().begun).toMatchObject({ action: 'activate' });
    expect(env.polis.written()).toEqual([]);
  });

  it('участников не прочитать до «начато» — «недоступно», после — «доделаем сами»', async () => {
    const early = env.students.findByStream;
    const down = async () => {
      throw new ServiceUnavailable('polis');
    };
    env.students.findByStream = down;
    expectErr(await activate(), 'SERVICE_UNAVAILABLE');
    expect(env.streams.saved).toEqual([]);

    env.students.findByStream = early;
    env.polis.on('openAppTask', () => {
      env.students.findByStream = down;
    });
    expectErr(await activate(), 'STREAM_POLIS_SILENT');
    expect(stored().begun).toMatchObject({ action: 'activate' });
  });

  it('запуск длиннее срока разбора: разбор ждёт очереди и отступает', async () => {
    // Разбор — своё задание, а не вызов изнутри операции
    const outside = AsyncResource.bind(finish);
    let retry: ReturnType<typeof finish> | undefined;
    env.polis.on('openAppTask', () => {
      retry ??= outside();
    });

    expectOk(await activate());

    expect(await retry).toEqual({ processed: 0, failed: 0 });
    const turns = ['tasks', 'study.lesson'];
    expect(env.deps.taskTurns.taken).toEqual([...turns, ...turns]);
    expect(goals()).toEqual(ALL);
    expect(stored().status).toBe('active');
  });
});

describe('завершение потока и учёба', () => {
  const complete = () =>
    new CompleteStreamUc(env.deps, StreamModuleDef).handle(
      { streamId: STREAM },
      mentor,
      REQ,
    );
  /** Человек вышел, а его цели школа не закрыла. */
  const left = (uuid: string) => {
    env.students.seed({ ...student(uuid), status: 'abandoned' });
  };
  const HUMAN = { kind: 'human', key: 'макет', text: 'Показать макет' };
  /** Задача человека в цели учебного проекта: polis такую цель не закроет. */
  const ask = (uuid: string) => {
    const goalId = student(uuid).goals?.[0]?.projects[0]?.goalId ?? '';
    expectOk(
      env.polis.study.open({
        ...HUMAN,
        polisId: testUuid(920),
        goalId,
        refs: {},
        personIds: [testUuid(1)],
      }),
    );
  };
  const STOPPED = (name: string) => [
    `${name}: stopped — Участие в потоке закончено, пройдено 0 уроков из 3`,
    '  Сайт-визитка: stopped — Участие в потоке закончено, пройдено 0 уроков из 2',
  ];
  const BOTH = [
    ...STOPPED('Айгерим — учёба'),
    ...STOPPED('Айгерим — учёба (2)'),
  ];

  beforeEach(async () => {
    expectOk(await activate());
    left(FIRST);
    left(SECOND);
  });

  it('вышли прямо в polis — их цели закрыты раньше проекта потока', async () => {
    let before: string[] = [];
    env.polis.on('completeProject', () => {
      before = goals();
    });

    expectOk(await complete());

    expect(before).toEqual(BOTH);
    expect(lessons()).toEqual([]);
    expect(stored().status).toBe('completed');
    for (const uuid of [FIRST, SECOND]) {
      expect(student(uuid).goals).toMatchObject([{ closed: true }]);
      expect(student(uuid).lesson).toBeUndefined();
    }
  });

  it('в цели задача человека — причина ментору; закрыли задачу — поток завершён', async () => {
    ask(FIRST);

    expectErr(await complete(), 'PROJECT_INSIDE_OPEN');
    expect(stored()).toMatchObject({ status: 'active' });
    expect(stored().begun).toBeUndefined();
    // Закрытое до отказа запись помнит: вернётся человек — цель будет новой
    expect(student(SECOND).goals).toMatchObject([{ closed: true }]);
    expect(student(FIRST).goals?.[0]?.closed).toBeUndefined();

    env.polis.study.close(HUMAN);
    expectOk(await complete());
    expect(goals()).toEqual(BOTH);
    expect(stored().status).toBe('completed');
  });

  it('целей у записей нет — в polis только проект потока', async () => {
    for (const uuid of [FIRST, SECOND]) {
      const { goals: _, lesson: __, ...row } = student(uuid);
      env.students.seed(row);
    }
    const before = env.polis.written().length;

    expectOk(await complete());

    expect(env.polis.written().slice(before)).toEqual(['completeProject']);
  });

  it.each(['stopProject', 'completeProject'])(
    'polis замолчал на %s — разбор доводит и закрывает ссылки',
    async (name) => {
      env.polis.refuse(name, SILENT);
      expectErr(await complete(), 'STREAM_POLIS_SILENT');

      env.polis.recover(name);
      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(goals()).toEqual(BOTH);
      expect(stored().status).toBe('completed');
      expect(student(SECOND).goals).toMatchObject([{ closed: true }]);
    },
  );
});
