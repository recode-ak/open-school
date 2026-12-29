import { beforeEach, describe, expect, it } from 'bun:test';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import { STREAM_TASK_KINDS, StreamModuleDef } from '@o-scl/domain/stream';
import type { Caller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamUser } from '../../stream.module';
import { GetCompletionHoldsUc } from './get-completion-holds.uc';
import {
  makeEnv,
  mentor,
  moderator,
  otherMentor,
  REQ,
  STREAM,
  state,
  student,
  T0,
} from './stream-uc.fixture';

// Что держит завершение потока, — вопрос к делам его полиса. Какие дела держат,
// решает `StreamHoldsDqs`; здесь — кому отвечают и как назван срок.

const { polisId } = new DerivedPolisIds(makeEnv().deps.polis.id, STREAM);
const MENTOR = mentor.subject().uuid;
const DAY = 86_400_000;
const review = {
  polisId,
  kind: 'peer-review.mentorReview',
  key: 'w',
  personIds: [MENTOR],
  expiresAt: T0 + DAY,
};

let env: ReturnType<typeof makeEnv>;
let tasks: AppTasksFake;

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('active'));
  tasks = new AppTasksFake();
});

const holds = (caller: Caller<StreamUser> = mentor) =>
  new GetCompletionHoldsUc(
    { ...env.deps, facades: new ModuleFacades([tasks.facade]) },
    StreamModuleDef,
  ).handle({ streamId: STREAM }, caller, REQ);

describe('getCompletionHolds', () => {
  it('держат отзывы — кого ждём и день школы, позже которого не ждут', async () => {
    tasks.seed(review);

    expect(expectOk(await holds())).toEqual({
      held: true,
      reviews: {
        userIds: [MENTOR],
        until: new Date(T0 + DAY).toISOString().slice(0, 10),
      },
    });
  });

  it('держит и другое — без отзывов, названо только оно', async () => {
    tasks.seed(review, {
      polisId,
      kind: STREAM_TASK_KINDS.outcomeDue,
      key: 'k',
      personIds: [MENTOR],
      text: 'Поставить итог студенту',
    });

    expect(expectOk(await holds())).toEqual({
      held: true,
      tasks: ['Поставить итог студенту'],
    });
  });

  it('ничего не держит — вопрос модератора тоже отвечен', async () => {
    expect(expectOk(await holds(moderator))).toEqual({ held: false });
  });

  it('polis молчит — отказ «сервис недоступен»', async () => {
    tasks.silence();

    expectErr(await holds(), 'SERVICE_UNAVAILABLE');
  });

  it.each([
    ['студент', student],
    ['ментор другого потока', otherMentor],
  ])('%s — ACCESS_DENIED, polis не спрошен', async (_, caller) => {
    expectErr(await holds(caller), 'ACCESS_DENIED');

    expect(tasks.facade.received).toEqual([]);
  });
});
