import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CompleteProjectUcDef,
  ProjectErrors,
} from '@o-scl/domain/projects/contract';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import { STREAM_TASK_KINDS, StreamModuleDef } from '@o-scl/domain/stream';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { CompleteStreamUc } from './complete-stream.uc';
import { makeEnv, mentor, REQ, STREAM, state, T0 } from './stream-uc.fixture';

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

let env: ReturnType<typeof makeEnv>;
let tasks: AppTasksFake;
/** Открытые дела в миг, когда школа завершает проект. */
let atCompletion: string[] | undefined;

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('active'));
  tasks = new AppTasksFake();
  atCompletion = undefined;
  tasks.facade.answer(CompleteProjectUcDef, () => {
    atCompletion = tasks.opened().map(({ key }) => key);
    return ok({}) as never;
  });
});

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
    expect(env.deps.taskTurns.taken).toEqual(['tasks']);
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
