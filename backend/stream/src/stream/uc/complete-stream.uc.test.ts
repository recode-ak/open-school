import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CompleteProjectUcDef,
  ListTasksUcDef,
  ProjectErrors,
  StopProjectUcDef,
} from '@o-scl/domain/projects/contract';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import {
  STREAM_TASK_KINDS,
  STUDY_LESSON,
  StreamModuleDef,
} from '@o-scl/domain/stream';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { CompleteStreamUc } from './complete-stream.uc';
import {
  makeEnv,
  mentor,
  REQ,
  STEP_1,
  STREAM,
  serveByStream,
  state,
  T0,
  walking,
} from './stream-uc.fixture';

// Открытое дело держит проект потока в polis (`PROJECT_INSIDE_OPEN`): «Завершить
// поток» и отзывы, чей срок вышел, школа закрывает до завершения. Держат только
// отзывы — отказывает сама, словами о них; что-то ещё — отвечает polis. В обоих
// случаях свои дела остаются открытыми.

const COMPLETABLE = {
  kind: STREAM_TASK_KINDS.completable,
  key: STREAM,
  personIds: [mentor.subject().uuid],
};
const review = (key: string, expiresAt: number) => ({
  kind: 'peer-review.mentorReview',
  key,
  personIds: [mentor.subject().uuid],
  expiresAt,
});

const [LEFT, STUDENT_GOAL, PROJECT_GOAL] = [
  testUuid(41),
  testUuid(42),
  testUuid(43),
];
const LESSON_ID = '22222222-2222-4222-8222-222222222222';
const LESSON = {
  kind: STUDY_LESSON,
  key: `${LEFT}:${LESSON_ID}`,
  personIds: [testUuid(44)],
};

let env: ReturnType<typeof makeEnv>;
let tasks: AppTasksFake;
/** Открытые дела в миг, когда школа завершает проект. */
let atCompletion: string[] | undefined;
/** Цели, которые школа остановила, по порядку. */
let stopped: string[];

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('active'));
  tasks = new AppTasksFake();
  atCompletion = undefined;
  stopped = [];
  tasks.facade.answer(StopProjectUcDef, ({ projectId }) => {
    stopped.push(projectId);
    return ok({}) as never;
  });
  tasks.facade.answer(CompleteProjectUcDef, () => {
    atCompletion = tasks.opened().map(({ key }) => key);
    return ok({}) as never;
  });
});

/** Человек вышел, а его цели и урок в polis школа не закрыла. */
const left = () => {
  env.students.seed({
    ...walking(LEFT, STEP_1, []),
    status: 'abandoned',
    goals: [
      {
        goalId: STUDENT_GOAL,
        projects: [
          {
            goalId: PROJECT_GOAL,
            projectId: '11111111-1111-4111-8111-111111111111',
          },
        ],
      },
    ],
    lesson: { lessonId: LESSON_ID, since: T0 },
  });
  serveByStream(env.students, LEFT);
};

const { polisId } = new DerivedPolisIds(makeEnv().deps.polis.id, STREAM);

const complete = () =>
  new CompleteStreamUc(
    {
      ...env.deps,
      facades: new ModuleFacades([env.course, env.polis.facade, tasks.facade]),
    },
    StreamModuleDef,
  ).handle({ streamId: STREAM }, mentor, REQ);

const outcomes = () => tasks.tasks.map((t) => [t.key, t.closed?.outcome]);

describe('CompleteStreamUc — дела полиса потока', () => {
  it('«Завершить поток» закрыто как сделанное, истёкший отзыв — по сроку, и только потом завершён проект', async () => {
    tasks.seed({ ...COMPLETABLE, polisId }, { ...review('w', T0), polisId });

    expectOk(await complete());

    expect(atCompletion).toEqual([]);
    expect(outcomes()).toEqual([
      [STREAM, 'done'],
      ['w', 'expired'],
    ]);
    expect(env.deps.taskTurns.taken).toEqual(['tasks', 'study.lesson']);
  });

  it('ждут только отзывы — отказ о них: polis не завершал, ни одно дело не тронуто', async () => {
    tasks.seed(
      { ...COMPLETABLE, polisId },
      { ...review('w', T0 + 1), polisId },
      { ...review('истёк', T0), polisId },
    );

    expectErr(await complete(), 'STREAM_REVIEWS_OPEN');

    expect(atCompletion).toBeUndefined();
    expect(tasks.written).toEqual([]);
    expect(env.streams.saved).toEqual([]);
  });

  it('срок круга вышел, а polis задачу ещё не закрыл — ждём его; закрыл — поток завершается', async () => {
    const round = { ...review('к', T0 - 1), kind: 'peer-review.ended' };
    tasks.seed({ ...COMPLETABLE, polisId }, { ...round, polisId });

    expectErr(await complete(), 'STREAM_REVIEWS_OPEN');
    expect(tasks.written).toEqual([]);

    for (const it of tasks.opened()) {
      if (it.kind === round.kind) it.closed = { outcome: 'expired' };
    }
    expectOk(await complete());

    expect(atCompletion).toEqual([]);
  });

  it('урок ушедшего открыт, а отзыв ждут — отказ об отзыве, цели и урок целы', async () => {
    left();
    tasks.seed({ ...LESSON, polisId }, { ...review('w', T0 + 1), polisId });

    expectErr(await complete(), 'STREAM_REVIEWS_OPEN');

    expect(tasks.written).toEqual([]);
    expect(stopped).toEqual([]);
    expect(env.streams.saved).toEqual([]);
  });

  it('урок ушедшего не держит: дела потока закрыты, урок и цели — вместе с потоком', async () => {
    left();
    tasks.seed({ ...COMPLETABLE, polisId }, { ...LESSON, polisId });

    expectOk(await complete());

    expect(atCompletion).toEqual([]);
    expect(outcomes()).toEqual([
      [STREAM, 'done'],
      [LESSON.key, 'cancelled'],
    ]);
    expect(stopped).toEqual([PROJECT_GOAL, STUDENT_GOAL]);
  });

  it('ждут не только отзывы — ни одно дело не тронуто, отвечает polis', async () => {
    tasks.seed(
      { ...COMPLETABLE, polisId },
      { ...review('w', T0 + 1), polisId },
      { kind: 'stream.outcomeDue', key: 'о', personIds: [], polisId },
    );
    tasks.facade.answer(CompleteProjectUcDef, () =>
      ProjectErrors.INSIDE_OPEN.err({ projects: [], polises: [], tasks: [] }),
    );

    expectErr(await complete(), 'PROJECT_INSIDE_OPEN');

    expect(tasks.written).toEqual([]);
    expect(env.streams.restoredOrThrow(STREAM).snapshot().status).toBe(
      'active',
    );
  });

  it('ждёт и задача человека, которой школа не заводила, — ни одно дело не тронуто, отвечает polis', async () => {
    tasks.seed({ ...COMPLETABLE, polisId });
    const app = { name: 'open-school', ...COMPLETABLE };
    tasks.facade.answer(
      ListTasksUcDef,
      () => ok([{ app }, { text: 'Договориться о зале' }]) as never,
    );
    tasks.facade.answer(CompleteProjectUcDef, () =>
      ProjectErrors.INSIDE_OPEN.err({ projects: [], polises: [], tasks: [] }),
    );

    expectErr(await complete(), 'PROJECT_INSIDE_OPEN');

    expect(tasks.written).toEqual([]);
  });

  it('дела другого потока и школы не мешают и не тронуты', async () => {
    tasks.seed(
      { ...review('чужой', T0 + 1), polisId: testUuid(1) },
      { ...review('чужой-истёк', T0), polisId: testUuid(1) },
    );

    expectOk(await complete());

    expect(tasks.written).toEqual([]);
  });

  it('polis молчит — отказ, у школы поток не начат завершаться', async () => {
    tasks.seed({ ...COMPLETABLE, polisId }).silence();

    expectErr(await complete(), 'SERVICE_UNAVAILABLE');

    expect(env.streams.saved).toEqual([]);
    expect(env.ctx.logs).toEqual([]);
  });

  it.each([
    ['читать', undefined],
    ['закрывать', STREAM_TASK_KINDS.completable],
  ])(
    'polis отказался дела %s — отказ тот же, а причина в журнале',
    async (_, kind) => {
      tasks
        .seed({ ...COMPLETABLE, polisId })
        .refuse(CoreErrors.SERVER_INTERNAL.make(), kind);

      expectErr(await complete(), 'SERVICE_UNAVAILABLE');

      expect(env.ctx.logs).toMatchObject([
        { level: 'error', meta: { code: 'SERVER_INTERNAL' } },
      ]);
    },
  );
});
