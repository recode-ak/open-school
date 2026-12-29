import { beforeEach, describe, expect, it } from 'bun:test';
import { AsyncResource } from 'node:async_hooks';
import type { StudentState } from '@o-scl/domain/stream';
import {
  StreamModuleDef,
  SyncStudyLessonsJobDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { JobSchedulePlanner, Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { F1, H1, H2, PROGRAM } from '../../polis/study-program.fixture';
import { CompleteStepUc } from '../uc/complete-step.uc';
import {
  BEGUN,
  inSession,
  issued,
  MENTOR_ID,
  makeEnv,
  owner,
  REQ,
  SCHOOL_POLIS,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
} from '../uc/student-uc.fixture';
import { SyncStudyLessonsJob } from './sync-study-lessons.job';

// Сверка уроков с polis: что школа считает открытым, то и уходит списком.
// Правила строки — `study-goals.dcs.test.ts` домена, здесь — кого берут, когда
// прогон пропускают и чем кончается гонка с концом урока.

const HOUR = 3_600_000;
const KIND = 'study.lesson';
const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const STAY = { from: T0, came: 'self' as const, periodId: testUuid(700) };

let env: ReturnType<typeof makeEnv>;
let job: SyncStudyLessonsJob;

const run = async () =>
  expectOk(await job.handle(Trace.forJob(SyncStudyLessonsJobDef)));
const complete = async (stepId: string) => {
  const uc = new CompleteStepUc(env.deps, StreamModuleDef);
  const input = { streamId: STREAM, studentId: STUDENT, stepId };
  return expectOk(await uc.handle(input, owner, REQ));
};
const lessons = () => env.polis.study.tasks(KIND).map(({ text }) => text);
const syncs = () =>
  env.polis.projects.received.filter(({ def }) => def.name === 'syncAppTasks');
const errors = () =>
  env.ctx.logs.filter(({ level }) => level === 'error').map((it) => it.message);
const studying = (extra: Partial<StudentState> = {}) =>
  inSession({
    currentStepId: H1,
    steps: [issued(H1)],
    stays: [STAY],
    ...extra,
  });
/** Урок, которого в записях школы нет. */
const strayLesson = (kind = KIND) =>
  expectOk(
    env.polis.study.open({
      kind,
      key: `${testUuid(900)}:x`,
      polisId: new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId,
      personIds: [testUuid(901)],
      text: 'Урок «Лишний»',
      refs: {},
    }),
  );
/** polis забыл открытый урок. */
const forget = () => {
  for (const task of env.polis.study.tasks(KIND)) env.polis.study.close(task);
};

beforeEach(async () => {
  env = makeEnv();
  job = new SyncStudyLessonsJob(env.deps, StreamModuleDef);
  env.polis.organizers = [MENTOR_ID];
  env.seedStreams(streamOf('active', { contentSnapshot: PROGRAM }));
  env.seedStudents(studying());
  // Первый урок пройден: цели заведены, открыт «Подвал»
  await complete(H1);
  await complete(H2);
});

describe('SyncStudyLessonsJob', () => {
  it('идёт раз в час', () => {
    const { schedule } = SyncStudyLessonsJobDef;
    expect(new JobSchedulePlanner().nextRunAfter(schedule, T0)).toBe(T0 + HOUR);
  });

  it('всё сошлось — тихий список из одного урока и ноль перемен', async () => {
    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(syncs().map(({ input }) => input)).toEqual([
      {
        kind: KIND,
        quiet: true,
        items: [expect.objectContaining({ text: 'Урок «Подвал»' })],
      },
    ]);
    expect(lessons()).toEqual(['Урок «Подвал»']);
  });

  it('пропавший урок возвращает, лишний закрывает, чужой вид не трогает', async () => {
    const [lost] = env.polis.study.tasks(KIND);
    forget();
    strayLesson();
    strayLesson('stream.outcomeDue');

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    const [found] = env.polis.study.tasks(KIND);
    expect(lessons()).toEqual(['Урок «Подвал»']);
    // Та же задача, что завела живая запись: ключ, цель, исполнитель, refs
    expect({ ...found, taskId: '' }).toEqual({ ...lost, taskId: '' } as never);
    expect(env.polis.study.tasks('stream.outcomeDue')).toHaveLength(1);
  });

  it('без открытого урока — не в списке: зачисленный, ушедший и записи до целей', async () => {
    env.seedStudents(
      studentState('enrolled', { uuid: testUuid(31), userId: testUuid(41) }),
      studentState('abandoned', { uuid: testUuid(32), userId: testUuid(42) }),
      studying({ uuid: testUuid(33), userId: testUuid(43) }),
    );

    await run();

    expect(syncs()[0]?.input).toMatchObject({ items: [{}] });
    expect(lessons()).toEqual(['Урок «Подвал»']);
  });

  it('поток не идёт — его уроков в списке нет', async () => {
    env.seedStreams(streamOf('completed', { contentSnapshot: PROGRAM }));

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(lessons()).toEqual([]);
  });

  it('polis не взял строку — ошибка в журнале, остальное сделано', async () => {
    const closed = env.polis.study.tasks(KIND)[0]?.goalId ?? '';
    forget();
    expectOk(env.polis.study.stop({ projectId: closed, reason: 'проверка' }));
    strayLesson();

    expect(await run()).toEqual({ processed: 1, failed: 1 });

    expect(errors()).toEqual([
      expect.stringMatching(
        /^Задачу study\.lesson .+ не взял: PROJECT_CLOSED$/,
      ),
    ]);
  });

  it('polis молчит — прогон неудачный, следующий доделает', async () => {
    forget();
    env.polis.refuse('syncAppTasks', SILENT);
    expect(await run()).toEqual({ processed: 0, failed: 1 });

    env.polis.recover('syncAppTasks');
    expect(await run()).toEqual({ processed: 1, failed: 0 });
  });
});

describe('SyncStudyLessonsJob и действия школы', () => {
  it('начатое действие ждёт разбора — урок студента как лежит, остальное сверено', async () => {
    env.polis.refuse('completeProject', SILENT);
    const uc = new CompleteStepUc(env.deps, StreamModuleDef);
    const input = { streamId: STREAM, studentId: STUDENT, stepId: F1 };
    expect((await uc.handle(input, owner, REQ)).ok).toBe(false);
    const before = env.polis.study.tasks(KIND);
    strayLesson();

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(env.polis.study.tasks(KIND)).toEqual(before);
  });

  it('начат поток — уроки его студентов как лежат, лишний закрыт', async () => {
    const begun = { action: 'complete' as const, at: T0, calledAt: T0 };
    env.streams.marks = async () => [
      { uuid: STREAM, version: 1, begun } as never,
    ];
    const before = env.polis.study.tasks(KIND);
    strayLesson();

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(env.polis.study.tasks(KIND)).toEqual(before);
  });

  it('начато, а уроков polis не прочитать — прогон неудачный, в polis не писали', async () => {
    env.seedStudents(studying({ begun: BEGUN }));
    env.polis.refuse('listAppTasks', SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });

    expect(syncs()).toEqual([]);
  });

  it('конец урока посреди прогона — ждёт его: старый список нового урока не закроет', async () => {
    const order: string[] = [];
    // Студент жмёт сам, а не изнутри прогона
    const outside = AsyncResource.bind(() => complete(F1));
    let ended: Promise<unknown> = Promise.resolve();
    env.polis.on('syncAppTasks', () => order.push('сверка'));
    env.polis.on('completeProject', () => order.push('конец урока'));
    const findStudying = env.students.findStudying;
    env.students.findStudying = async () => {
      const list = await findStudying();
      ended = outside();
      // Без очереди конец урока успел бы записать новый урок здесь
      await Bun.sleep(5);
      return list;
    };

    await run();
    await ended;

    expect(order).toEqual(['сверка', 'конец урока']);
    expect(lessons()).toEqual(['Урок «Корзина»']);
  });
});
