import { describe, expect, test } from 'bun:test';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ReviewWorldPolis, usersNamed } from '@o-scl/fe-app/testing';
import { SchoolReviewsScreenDef } from '@o-scl/ui';
import { CoreErrors, ErrorDef, err, ok } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { MENTOR_1, MENTOR_2, SCHOOL_FACTS } from '../school-facts.test-kit';
import { SchoolTestSet } from '../school-test-set.test-kit';

// Код отзывов о школе на кругах polis: потоки школы, один отзыв о менторе, имена.
// Второй ментор сам учится у первого: отзыв о нём-студенте сюда не попадает.

const STREAM_1 = testUuid('поток 1');
const STREAM_2 = testUuid('поток 2');
const STUDENT = testUuid('студент');
const DAY = 86_400_000;
const STARTED = Date.UTC(2026, 7, 1, 4);
const CLOSED = Date.UTC(2026, 8, 20, 10);
const NAMES = {
  ...{ [MENTOR_1]: 'Алексей Ментор', [MENTOR_2]: 'Мария Ментор' },
  [STUDENT]: 'Иван Студент',
};

type Data = DataOf<typeof SchoolReviewsScreenDef>;

/** Поток школы в ответе `listStreams`: полная запись, как отдаёт домен. */
const streamOf = (uuid: string, mentorId: string, startDate = STARTED) => ({
  ...{ uuid, mentorId, startDate, polisId: streamPolisOf(uuid) },
  ...{ schoolId: SCHOOL_FACTS.id, moduleId: testUuid('модуль') },
  ...{ title: 'JS Core', description: 'Описание потока' },
  ...{ status: 'completed' as const, contentSnapshot: [] },
  ...{ requiresEnrollmentKey: false, idleTermDays: 30 },
  ...{ createdAt: STARTED, updatedAt: STARTED, version: 1 },
});

const STREAMS = [streamOf(STREAM_1, MENTOR_1), streamOf(STREAM_2, MENTOR_2)];

const polisOf = () =>
  new ReviewWorldPolis()
    .with({
      ...{ streamId: STREAM_1, mentorId: MENTOR_1, subjectId: STUDENT },
      closedAt: CLOSED,
      said: {
        [STUDENT]: { [MENTOR_1]: 'о первом менторе' },
        [MENTOR_1]: { [STUDENT]: 'о студенте' },
      },
    })
    .with({
      ...{ streamId: STREAM_2, mentorId: MENTOR_2, subjectId: STUDENT },
      closedAt: CLOSED + DAY,
      said: { [STUDENT]: { [MENTOR_2]: 'о втором менторе' } },
    })
    .with({
      ...{ streamId: STREAM_1, mentorId: MENTOR_1, subjectId: MENTOR_2 },
      closedAt: CLOSED + 2 * DAY,
      said: { [MENTOR_1]: { [MENTOR_2]: 'о менторе как о студенте' } },
    });

const kitOf = (polis = polisOf(), streams = STREAMS) => {
  const kit = new RuntimeKit(SchoolTestSet.codes(SCHOOL_FACTS));
  polis.answerIn(kit);
  kit.ucs.answer(GetUsersByIdsUcDef, usersNamed(NAMES));
  kit.ucs.answer(ListStreamsUcDef, ok(streams));
  return kit;
};

const open = (kit: RuntimeKit, page: number) =>
  kit.runtime.open(SchoolReviewsScreenDef.at({ page }), RuntimeKit.options());

const dataAt = async (kit: RuntimeKit, page = 0) =>
  (await open(kit, page)).view().data as Data;

/** Ввод единственного чтения отзывов. */
const askedOf = (kit: RuntimeKit) =>
  kit.ucs.calls.find(({ uc }) => uc === ListPersonAnswersUcDef.name)?.input as {
    personIds: string[];
    polisIds: string[];
  };

describe('отзывы о школе из polis — чтения', () => {
  test('потоки, один отзыв о менторах в их полисах и имена', async () => {
    const kit = kitOf();

    const { review, ...place } = await dataAt(kit);

    expect(place).toEqual({ index: 0, total: 2 });
    expect(review).toMatchObject({
      occasion: { stream: 'JS Core', mentor: 'Мария Ментор' },
      author: { name: 'Иван Студент', role: 'student' },
      recipient: { name: 'Мария Ментор', role: 'mentor' },
      text: 'о втором менторе',
    });
    expect(kit.ucs.calls.map(({ uc, input }) => ({ uc, input }))).toEqual([
      { uc: 'listStreams', input: { schoolId: SCHOOL_FACTS.id } },
      {
        uc: 'listPersonAnswers',
        input: {
          personIds: [MENTOR_1, MENTOR_2],
          polisIds: [streamPolisOf(STREAM_1), streamPolisOf(STREAM_2)],
          asCodes: ['mentor'],
          ...{ offset: 0, limit: 50 },
        },
      },
      { uc: 'getUsersByIds', input: { userIds: [STUDENT, MENTOR_2] } },
    ]);
  });

  test('ментор ещё и студент — отзыва о нём-студенте здесь нет', async () => {
    const kit = kitOf();

    const texts = [await dataAt(kit, 0), await dataAt(kit, 1)].map(
      ({ review }) => review?.text,
    );

    expect(texts).toEqual(['о втором менторе', 'о первом менторе']);
  });

  test('потоков нет — пусто, polis не спрошен', async () => {
    const kit = kitOf(polisOf(), []);

    expect(await dataAt(kit)).toEqual({ index: 0, total: 0 });
    expect(kit.ucs.names()).toEqual(['listStreams']);
  });

  test('потоков больше ста — сто последних, и экран это знает', async () => {
    const many = Array.from({ length: 101 }, (_, n) =>
      streamOf(testUuid(`поток ${n}`), MENTOR_1, STARTED + n * DAY),
    );
    const kit = kitOf(polisOf(), many);

    expect(await dataAt(kit)).toMatchObject({ onlyLatest: 100 });
    expect(askedOf(kit).polisIds).toHaveLength(100);
    expect(askedOf(kit).polisIds).not.toContain(
      streamPolisOf(testUuid('поток 0')),
    );
  });

  test('51 отзыв — каждый ровно один раз; номер за концом — последний', async () => {
    const polis = new ReviewWorldPolis();
    for (let n = 0; n < 51; n++) {
      polis.with({
        ...{ streamId: STREAM_1, mentorId: MENTOR_1, subjectId: STUDENT },
        closedAt: CLOSED + n * DAY,
        said: { [STUDENT]: { [MENTOR_1]: `отзыв ${n}` } },
      });
    }
    const kit = kitOf(polis);
    const seen = new Set<string | undefined>();
    for (let page = 0; page < 51; page++) {
      seen.add((await dataAt(kit, page)).review?.text);
    }

    expect(seen.size).toBe(51);
    expect(await dataAt(kit, 90)).toMatchObject({ index: 50, total: 51 });
  });
});

describe('отзывы о школе из polis — отказ и листание', () => {
  test('polis молчит — отказ экрана, а не «отзывов нет»', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      ListPersonAnswersUcDef,
      err(
        ErrorDef.serialize(
          CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }),
        ),
      ),
    );

    const view = (await open(kit, 0)).view();

    expect(view.data).toBeUndefined();
    expect(view).toMatchObject({ refusal: { code: 'SERVICE_UNAVAILABLE' } });
  });

  test('«След.» и «Пред.» — соседние номера, на краях их нет', async () => {
    const instance = await open(kitOf(), 0);

    const next = await instance.act({
      ...{ action: 'next', revision: 1, trace: requestTrace('r-act') },
    });

    expect(next).toMatchObject({ address: { params: { page: 1 } } });
    expect(instance.view().actions.map(({ name }) => name)).toEqual(['next']);
  });
});

test('ходы карточки: чужому — только прежний текст, адресату — и своё слово', async () => {
  const kit = kitOf();
  const at = SchoolReviewsScreenDef.at({ page: 0 });
  const mine = await kit.runtime.open(
    at,
    RuntimeKit.options({ subject: { uuid: MENTOR_2 } }),
  );

  const actionsOf = (screen: typeof mine) =>
    screen.view().actions.map(({ name }) => name);

  expect(actionsOf(mine)).toContain('ownWord');
  expect(actionsOf(await open(kit, 0))).not.toContain('ownWord');
});
