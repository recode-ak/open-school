import { describe, expect, test } from 'bun:test';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { streamMembersOf, streamPolisOf } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ReviewWorldPolis, usersNamed } from '@o-scl/fe-app/testing';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { optionsOf } from '../peer-review-rounds.test-kit';
import { PeerReviewTestSet } from '../peer-review-test-set.test-kit';

// Код отзывов потока на кругах polis: состав потока, один отзыв, имена — больше
// ничего. Отбор — люди потока и его полис: отзыв о менторе из другого потока, где
// он сам учился, сюда не попадает.

const STREAM = testUuid('поток');
const OTHER = testUuid('другой поток');
const MENTOR = testUuid('ментор');
const SUBJECT = testUuid('студент');
const PEER = testUuid('соученик');
const TEACHER = testUuid('ментор ментора');
const DAY = 86_400_000;
const STARTED = Date.UTC(2026, 9, 1, 5);
const CLOSED = Date.UTC(2026, 10, 20, 12);
const NAMES = {
  ...{ [MENTOR]: 'Алексей Ментор', [SUBJECT]: 'Иван Студент' },
  ...{ [PEER]: 'Ольга Соученица', [TEACHER]: 'Тимур Учитель' },
};

type Data = DataOf<typeof ScopeReviewsScreenDef>;

const student = (userId: string, status: 'active' | 'advanced') => ({
  ...{ studentId: testUuid(`запись ${userId}`), userId, status },
  ...{ neverStarted: false, inProgress: status === 'active' },
});

const MEMBERS = streamMembersOf({
  ...{ polisId: streamPolisOf(STREAM), title: 'JS Core', startDate: STARTED },
  mentorId: MENTOR,
  students: [student(SUBJECT, 'advanced'), student(PEER, 'active')],
});

/** Круг, где студент написал ментору и соученику, а ментор — студенту. */
const polisOf = () =>
  new ReviewWorldPolis().with({
    ...{ streamId: STREAM, mentorId: MENTOR, subjectId: SUBJECT },
    ...{ classmateIds: [PEER], closedAt: CLOSED },
    said: {
      [MENTOR]: { [SUBJECT]: 'о студенте' },
      [SUBJECT]: { [MENTOR]: 'о менторе', [PEER]: 'о соученике' },
    },
  });

const kitOf = (polis = polisOf()) => {
  const kit = new RuntimeKit(PeerReviewTestSet.codes());
  polis.answerIn(kit);
  kit.ucs.answer(GetUsersByIdsUcDef, usersNamed(NAMES));
  kit.ucs.answer(GetStreamMembersUcDef, ok(MEMBERS));
  return kit;
};

const open = (kit: RuntimeKit, page: number, reviewId?: string) =>
  kit.runtime.open(
    ScopeReviewsScreenDef.at({
      ...{ streamId: STREAM, page },
      ...(reviewId === undefined ? {} : { reviewId }),
    }),
    RuntimeKit.options(),
  );

const dataAt = async (kit: RuntimeKit, page: number) =>
  (await open(kit, page)).view().data as Data;

describe('отзывы потока из polis — чтения', () => {
  test('состав, один отзыв и имена; о каждом — из своего круга и в своей роли', async () => {
    const kit = kitOf();

    const { review, ...place } = await dataAt(kit, 0);

    expect(place).toEqual({ index: 0, total: 3 });
    expect(review).toMatchObject({
      occasion: { stream: 'JS Core', mentor: 'Алексей Ментор' },
      author: { name: 'Алексей Ментор', role: 'mentor' },
      recipient: { name: 'Иван Студент', status: 'completed_passed' },
      ...{ text: 'о студенте', asked: 1, answered: 1 },
    });
    expect(kit.ucs.calls.map(({ uc, input }) => ({ uc, input }))).toEqual([
      { uc: 'getStreamMembers', input: { streamId: STREAM } },
      {
        uc: 'listPersonAnswers',
        input: {
          personIds: [MENTOR, SUBJECT, PEER],
          polisIds: [streamPolisOf(STREAM)],
          asCodes: ['mentor', 'student', 'classmate'],
          ...{ offset: 0, limit: 1 },
        },
      },
      { uc: 'getUsersByIds', input: { userIds: [MENTOR, SUBJECT] } },
    ]);
  });

  test('о соученике — статус из уже прочитанного состава', async () => {
    const kit = kitOf();

    const { review } = await dataAt(kit, 2);

    expect(review?.text).toBe('о соученике');
    expect(review?.recipient).toEqual({
      ...{ name: 'Ольга Соученица', role: 'student', status: 'studying' },
    });
    expect(kit.ucs.names()).toHaveLength(3);
  });

  test('ментор здесь — студент в другом потоке: тот отзыв сюда не попал', async () => {
    const polis = polisOf().with({
      ...{ streamId: OTHER, mentorId: TEACHER, subjectId: MENTOR },
      closedAt: CLOSED + DAY,
      said: { [TEACHER]: { [MENTOR]: 'как о студенте' } },
    });
    const kit = kitOf(polis);
    const texts = [];
    for (const page of [0, 1, 2]) {
      const { review, total } = await dataAt(kit, page);
      texts.push([review?.text, review?.recipient.role, total]);
    }

    expect(texts).toEqual([
      ['о студенте', 'student', 3],
      ['о менторе', 'mentor', 3],
      ['о соученике', 'student', 3],
    ]);
  });

  test('51 отзыв — листая, каждый встречаешь один раз', async () => {
    const polis = new ReviewWorldPolis();
    for (let n = 0; n < 51; n++) {
      polis.with({
        ...{ streamId: STREAM, mentorId: MENTOR, subjectId: SUBJECT },
        closedAt: CLOSED + n * DAY,
        said: { [SUBJECT]: { [MENTOR]: `отзыв ${n}` } },
      });
    }
    const kit = kitOf(polis);
    const seen = new Set<string | undefined>();
    let instance = await open(kit, 0);
    for (let n = 0; n < 51; n++) {
      const { review, index } = instance.view().data as Data;
      expect(index).toBe(n);
      seen.add(review?.text);
      if (n < 50) instance = await open(kit, index + 1);
    }

    expect(seen.size).toBe(51);
    expect(instance.view().actions.map(({ name }) => name)).toEqual([
      'prev',
      'toStream',
    ]);
  });

  test('номер за концом — последний отзыв; ссылка на прежний отзыв открывает самый новый', async () => {
    expect(await dataAt(kitOf(), 40)).toMatchObject({ index: 2, total: 3 });

    const linked = await open(kitOf(), 0, testUuid('прежний отзыв'));
    expect(linked.view().data).toMatchObject({ index: 0, total: 3 });
  });

  test('окно ещё открыто — отзывов нет', async () => {
    const polis = new ReviewWorldPolis().with({
      ...{ streamId: STREAM, mentorId: MENTOR, subjectId: SUBJECT },
      said: { [SUBJECT]: { [MENTOR]: 'ещё не видно' } },
    });
    const kit = kitOf(polis);

    expect(await dataAt(kit, 0)).toEqual({ index: 0, total: 0 });
    expect(kit.ucs.names()).toEqual(['getStreamMembers', 'listPersonAnswers']);
  });
});

describe('отзывы потока из polis — отказы и переходы', () => {
  test('polis молчит — отказ экрана, а не «отзывов нет»', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      ListPersonAnswersUcDef,
      err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const view = (await open(kit, 0)).view();

    expect(view.data).toBeUndefined();
    expect(view).toMatchObject({ refusal: { code: 'SERVICE_UNAVAILABLE' } });
  });

  test('потока нет — отказ «поток не найден», polis не спрошен', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStreamMembersUcDef, ok(undefined));

    const view = (await open(kit, 0)).view();

    expect(view).toMatchObject({
      refusal: { code: StreamErrors.NOT_FOUND.code },
    });
    expect(kit.ucs.names()).toEqual(['getStreamMembers']);
  });

  test('снятый отзыв — с днём снятия и ходом к прежнему; «Дописать своё» — адресату', async () => {
    const kit = kitOf(
      new ReviewWorldPolis().with({
        ...{ streamId: STREAM, mentorId: MENTOR, subjectId: SUBJECT },
        ...{ closedAt: CLOSED, takenBack: { [SUBJECT]: [MENTOR] } },
        said: { [SUBJECT]: { [MENTOR]: 'о менторе' } },
      }),
    );
    const openAs = async (uuid: string) => {
      const at = ScopeReviewsScreenDef.at({ streamId: STREAM, page: 0 });
      return (await kit.runtime.open(at, optionsOf(uuid))).view();
    };

    const [mine, others] = [await openAs(MENTOR), await openAs(PEER)];

    const { review } = mine.data as Data;
    expect(review).not.toHaveProperty('text');
    expect(review?.takenBackAt).toBe(CLOSED + 60_000);
    const namesOf = ({ actions }: typeof mine) =>
      actions.map(({ name }) => name);
    expect(namesOf(mine)).toEqual(['history', 'ownWord', 'toStream']);
    expect(namesOf(others)).toEqual(['history', 'toStream']);
  });

  test('«След.» — свой адрес от показанного номера, «К потоку» — его карточка', async () => {
    const kit = kitOf();
    const instance = await open(kit, 0);
    const trace = requestTrace('r-act');

    const next = await instance.act({ action: 'next', revision: 1, trace });
    const back = await instance.act({ action: 'toStream', revision: 1, trace });

    expect(next).toMatchObject({
      address: { params: { streamId: STREAM, page: 1 } },
    });
    expect(back).toMatchObject({
      address: {
        ...{ screen: 'openSchoolUi/streams/streamCard' },
        params: { streamId: STREAM },
      },
    });
  });
});
