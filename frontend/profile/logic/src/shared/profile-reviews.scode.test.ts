import { describe, expect, test } from 'bun:test';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ReviewWorldPolis, usersNamed } from '@o-scl/fe-app/testing';
import { ProfileReviewsScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { ProfileTestSet } from '../profile-test-set.test-kit';
import {
  AUTHOR,
  MENTOR,
  OWNER,
  refuse,
  STREAM_START,
  streamIdOf,
  streamRecordOf,
  subjectContext,
  VIEWER,
  WORLD_NAMES,
} from '../profile-world.test-kit';

// Код отзывов о человеке на кругах polis: поток, один отзыв, имена. Человек здесь —
// и ментор, и студент: роль адреса решает, какие отзывы видны.

const STREAM = streamIdOf(1);
const OTHER = streamIdOf(2);
const DAY = 86_400_000;
const CLOSED = Date.UTC(2026, 9, 20, 10);

type Role = 'mentor' | 'student';
type Data = DataOf<typeof ProfileReviewsScreenDef>;

/** Об `OWNER`: как о менторе, как о студенте (от ментора) и как о соученике. */
const polisOf = () =>
  new ReviewWorldPolis()
    .with({
      ...{ streamId: STREAM, mentorId: OWNER, subjectId: AUTHOR },
      closedAt: CLOSED + 2 * DAY,
      said: { [AUTHOR]: { [OWNER]: 'как о менторе' } },
    })
    .with({
      ...{ streamId: STREAM, mentorId: MENTOR, subjectId: OWNER },
      closedAt: CLOSED + DAY,
      said: { [MENTOR]: { [OWNER]: 'как о студенте' } },
    })
    .with({
      ...{ streamId: STREAM, mentorId: MENTOR, subjectId: AUTHOR },
      ...{ classmateIds: [OWNER], closedAt: CLOSED },
      said: { [AUTHOR]: { [OWNER]: 'как о соученике' } },
    });

const kitOf = (polis = polisOf()) => {
  const kit = new RuntimeKit(ProfileTestSet.codes());
  polis.answerIn(kit);
  kit.ucs.answer(GetUsersByIdsUcDef, usersNamed(WORLD_NAMES));
  kit.ucs.answer(GetStreamUcDef, ok(streamRecordOf(STREAM)));
  return kit;
};

const open = (kit: RuntimeKit, role: Role, page = 0) =>
  kit.runtime.open(
    ProfileReviewsScreenDef.at({
      ...{ userId: OWNER, streamId: STREAM, role, page },
    }),
    RuntimeKit.options(subjectContext(VIEWER)),
  );

const dataAt = async (kit: RuntimeKit, role: Role, page = 0) =>
  (await open(kit, role, page)).view().data as Data;

describe('отзывы о человеке из polis — чтения', () => {
  test('поток, один отзыв в его полисе и имена; карточка собрана', async () => {
    const kit = kitOf();

    const { review, ...place } = await dataAt(kit, 'mentor');

    expect(place).toEqual({ index: 0, total: 1 });
    expect(review).toMatchObject({
      occasion: { stream: 'JS Core — Поток 1', studiedFrom: STREAM_START },
      author: { role: 'student', status: 'completed_passed' },
      recipient: { role: 'mentor' },
      ...{ text: 'как о менторе', asked: 1, answered: 1 },
    });
    expect(kit.ucs.calls.map(({ uc, input }) => ({ uc, input }))).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      {
        uc: 'listPersonAnswers',
        input: {
          personIds: [OWNER],
          polisIds: [streamPolisOf(STREAM)],
          asCodes: ['mentor'],
          ...{ offset: 0, limit: 50 },
        },
      },
      { uc: 'getUsersByIds', input: { userIds: [AUTHOR, OWNER] } },
    ]);
  });

  test('как о студенте — от ментора и соучеников, без отзывов о менторе', async () => {
    const kit = kitOf();

    const shown = [
      await dataAt(kit, 'student', 0),
      await dataAt(kit, 'student', 1),
    ];

    expect(shown.map(({ review, total }) => [review?.text, total])).toEqual([
      ['как о студенте', 2],
      ['как о соученике', 2],
    ]);
    expect(shown.map(({ review }) => review?.recipient.role)).toEqual([
      'student',
      'student',
    ]);
  });

  test('отзывы из другого потока сюда не попадают', async () => {
    const polis = new ReviewWorldPolis().with({
      ...{ streamId: OTHER, mentorId: OWNER, subjectId: AUTHOR },
      closedAt: CLOSED,
      said: { [AUTHOR]: { [OWNER]: 'в другом потоке' } },
    });

    expect(await dataAt(kitOf(polis), 'mentor')).toEqual({
      ...{ index: 0, total: 0 },
    });
  });

  test('51 отзыв — каждый ровно один раз; номер за концом — последний', async () => {
    const polis = new ReviewWorldPolis();
    for (let n = 0; n < 51; n++) {
      polis.with({
        ...{ streamId: STREAM, mentorId: OWNER, subjectId: AUTHOR },
        closedAt: CLOSED + n * DAY,
        said: { [AUTHOR]: { [OWNER]: `отзыв ${n}` } },
      });
    }
    const kit = kitOf(polis);
    const seen = new Set<string | undefined>();
    for (let page = 0; page < 51; page++) {
      seen.add((await dataAt(kit, 'mentor', page)).review?.text);
    }

    expect(seen.size).toBe(51);
    expect(await dataAt(kit, 'mentor', 90)).toMatchObject({ index: 50 });
  });
});

describe('отзывы о человеке из polis — отказы и листание', () => {
  test('polis молчит — отказ экрана, а не «отзывов нет»', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      ListPersonAnswersUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const view = (await open(kit, 'mentor')).view();

    expect(view.data).toBeUndefined();
    expect(view).toMatchObject({ refusal: { code: 'SERVICE_UNAVAILABLE' } });
  });

  test('поток не прочёлся — отказ экрана: без полиса отзывы не отобрать', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetStreamUcDef,
      refuse(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    const view = (await open(kit, 'mentor')).view();

    expect(view).toMatchObject({
      refusal: { code: StreamErrors.NOT_FOUND.code },
    });
    expect(kit.ucs.names()).toEqual(['getStream']);
  });

  test('«След.» — тот же человек, поток и роль', async () => {
    const instance = await open(kitOf(), 'student');

    const next = await instance.act({
      ...{ action: 'next', revision: 1, trace: requestTrace('r-act') },
    });

    expect(next).toMatchObject({
      address: {
        params: { userId: OWNER, streamId: STREAM, role: 'student', page: 1 },
      },
    });
  });
});

test('«Дописать своё» — только тому, о ком отзыв', async () => {
  const kit = kitOf();
  const at = ProfileReviewsScreenDef.at({
    ...{ userId: OWNER, streamId: STREAM, role: 'mentor', page: 0 },
  });
  const mine = await kit.runtime.open(
    at,
    RuntimeKit.options(subjectContext(OWNER)),
  );

  const actionsOf = (screen: typeof mine) =>
    screen.view().actions.map(({ name }) => name);

  expect(actionsOf(mine)).toContain('ownWord');
  expect(actionsOf(await open(kit, 'mentor'))).not.toContain('ownWord');
});
