import { describe, expect, test } from 'bun:test';
import {
  GetReviewOccasionsUcDef,
  ListScopeReviewsUcDef,
  type ReviewDirection,
  type ScopeReviewsProjection,
  type StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamMembersUcDef } from '@o-scl/domain/stream/contract';
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  campaignId,
  MENTOR,
  NAMES,
  PEER_A,
  PEER_B,
  ReviewWorld,
  refuse,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-campaigns.test-kit';
import { PeerReviewTestSet } from '../peer-review-test-set.test-kit';

// Код отзывов потока S07: по одной карточке, новые сверху. Чтения: поток,
// отзывы, повод показанного отзыва, состав потока (только если адресат —
// одногруппник), имена автора, адресата, субъекта и ментора одним запросом.
// Шапка повода — поток, ментор и срок учёбы: со старта потока до итога
// (открытия кампании). Статус адресата: субъект — исход кампании,
// одногруппник — статус в потоке сейчас.
// Листание — свой адрес от фактического номера, «К потоку» — переход на
// карточку потока.

const trace = requestTrace('r-act');

const SCREEN = 'openSchoolUi/peer-review/scopeReviews';
const CAMPAIGN = campaignId(1);
const AT = Date.UTC(2026, 10, 20, 10);
/** Итог субъекта — открытие кампании: неделя после старта потока (`AT`). */
const SETTLED = AT + 7 * 24 * 60 * 60_000;

/** Отзыв группы адресата в ответе `listScopeReviews`. */
type ScopeReview =
  ScopeReviewsProjection['recipients'][number]['reviews'][number];

type Scope = DataOf<typeof ScopeReviewsScreenDef>;

/** Отзыв в ответе `listScopeReviews`; что не задано — субъект о менторе. */
type ReviewSpec = {
  readonly authorId?: string;
  readonly recipientId?: string;
  readonly direction?: ReviewDirection;
  readonly authorOutcome?: StudentOutcome;
  /** Минуты от `AT`: порядок «новые сверху» — по ним. */
  readonly minute?: number;
};

const reviewId = (n: number) =>
  `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`;

/** Студент потока в ответе `getStreamMembers`. */
type MemberSpec = {
  readonly userId: string;
  readonly status:
    | 'enrolled'
    | 'active'
    | 'abandoned'
    | 'advanced'
    | 'not_advanced';
  readonly neverStarted?: boolean;
};

const DEFAULT_MEMBERS: readonly MemberSpec[] = [
  { userId: SUBJECT, status: 'advanced' },
  { userId: PEER_A, status: 'active' },
  { userId: PEER_B, status: 'abandoned' },
];

/**
 * Исполнитель: мир отвечает за поток (старт — `AT`) и имена; отзывы, повод
 * кампании `CAMPAIGN` (субъект `SUBJECT`, исход `completed_passed`, итог —
 * `settledAt`) и состав потока — из аргументов.
 */
const kitOf = (
  reviews: readonly ReviewSpec[],
  members: readonly MemberSpec[] = DEFAULT_MEMBERS,
  world = new ReviewWorld(),
  settledAt = SETTLED,
) => {
  const kit = world.serve(new RuntimeKit(PeerReviewTestSet.codes()));
  kit.ucs
    .answer(ListScopeReviewsUcDef, (call) => {
      const groups = new Map<string, ScopeReview[]>();
      reviews.forEach((spec, i) => {
        const recipientId = spec.recipientId ?? MENTOR;
        const group = groups.get(recipientId) ?? [];
        group.push({
          reviewId: reviewId(i + 1),
          scopeId: STREAM_1,
          campaignId: CAMPAIGN,
          authorId: spec.authorId ?? SUBJECT,
          direction: spec.direction ?? 'student_mentor',
          ...(spec.direction === 'mentor_student'
            ? {}
            : { authorOutcome: spec.authorOutcome ?? 'completed_passed' }),
          text: `Отзыв номер ${i + 1}, текст вымышленный.`,
          createdAt: AT + (spec.minute ?? i) * 60_000,
        });
        groups.set(recipientId, group);
      });
      return ok({
        scopeIds: (call.input as { scopeIds: string[] }).scopeIds,
        recipients: [...groups].map(([recipientId, items]) => ({
          recipientId,
          reviews: items,
        })),
      });
    })
    .answer(GetReviewOccasionsUcDef, (call) => {
      const { campaignIds } = call.input as { campaignIds: string[] };
      return ok({
        occasions: campaignIds
          .filter((id) => id === CAMPAIGN)
          .map((id) => ({
            campaignId: id,
            context: 'stream_fate',
            scopeId: STREAM_1,
            subjectId: SUBJECT,
            subjectOutcome: 'completed_passed',
            mentorId: MENTOR,
            openedAt: settledAt,
          })),
      });
    })
    .answer(GetStreamMembersUcDef, () =>
      ok(
        streamMembersOf({
          mentorId: MENTOR,
          students: members.map((member, i) => ({
            studentId: `00000000-0000-4000-8000-0000000f${String(i + 1).padStart(4, '0')}`,
            userId: member.userId,
            status: member.status,
            neverStarted: member.neverStarted === true,
            inProgress:
              member.status === 'active' || member.status === 'enrolled',
          })),
        }),
      ),
    );
  return kit;
};

const denied = () =>
  refuse(
    CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
  );

const open = (
  kit: RuntimeKit,
  page = 0,
  extra: { streamId?: string; reviewId?: string } = {},
) =>
  kit.runtime.open(
    ScopeReviewsScreenDef.at({
      streamId: extra.streamId ?? STREAM_1,
      page,
      ...(extra.reviewId === undefined ? {} : { reviewId: extra.reviewId }),
    }),
    RuntimeKit.options(),
  );

type Opened = Awaited<ReturnType<typeof open>>;

/** Данные готового экрана: отказ загрузки роняет тест до разбора данных. */
const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as Scope;
};

const available = (screen: Opened) =>
  screen
    .view()
    .actions.filter((action) => action.availability.kind === 'available')
    .map((action) => action.name)
    .sort();

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const SUBJECT_TO_MENTOR: ReviewSpec = {};
const SUBJECT_TO_PEER: ReviewSpec = {
  recipientId: PEER_A,
  direction: 'student_student',
};
const MENTOR_TO_SUBJECT: ReviewSpec = {
  authorId: MENTOR,
  recipientId: SUBJECT,
  direction: 'mentor_student',
};

describe('отзывы потока — чтения', () => {
  test('listScopeReviews — только потоком из адреса, без фильтра', async () => {
    const kit = kitOf([SUBJECT_TO_MENTOR]);

    await open(kit);

    expect(callsOf(kit, 'listScopeReviews').map((c) => c.input)).toEqual([
      { scopeIds: [STREAM_1] },
    ]);
  });

  test('адресат — ментор: чтения — поток, отзывы, повод, имена; состав потока не нужен', async () => {
    const kit = kitOf([SUBJECT_TO_MENTOR]);

    await open(kit);

    expect(kit.ucs.names()).toEqual([
      'getStream',
      'listScopeReviews',
      'getReviewOccasions',
      'getUsersByIds',
    ]);
    expect(callsOf(kit, 'getReviewOccasions')[0]?.input).toEqual({
      campaignIds: [CAMPAIGN],
    });
  });

  test('адресат — одногруппник: состав потока читается перед именами', async () => {
    const kit = kitOf([SUBJECT_TO_PEER]);

    await open(kit);

    expect(kit.ucs.names()).toEqual([
      'getStream',
      'listScopeReviews',
      'getReviewOccasions',
      'getStreamMembers',
      'getUsersByIds',
    ]);
    expect(callsOf(kit, 'getStreamMembers')[0]?.input).toEqual({
      streamId: STREAM_1,
    });
  });

  test('имена — один вызов: автор, адресат и ментор показанного отзыва', async () => {
    const kit = kitOf([SUBJECT_TO_PEER, MENTOR_TO_SUBJECT]);

    await open(kit, 1);

    const calls = callsOf(kit, 'getUsersByIds');
    expect(calls).toHaveLength(1);
    const input = calls[0]?.input as { userIds: string[] } | undefined;
    expect([...(input?.userIds ?? [])].sort()).toEqual(
      [PEER_A, SUBJECT, MENTOR].sort(),
    );
  });
});

describe('отзывы потока — пусто', () => {
  test('отзывов нет — карточки нет, повод и имена не читаются', async () => {
    const kit = kitOf([]);

    const data = dataOf(await open(kit));

    expect(data).toEqual({ index: 0, total: 0 });
    expect(kit.ucs.names()).toEqual(['getStream', 'listScopeReviews']);
  });

  test('отзывов нет — только «К потоку»', async () => {
    expect(available(await open(kitOf([])))).toEqual(['toStream']);
  });
});

describe('отзывы потока — карточка', () => {
  test('субъект о менторе: повод с потоком, ментором и сроком учёбы, автор со снимком исхода, ментор без статуса', async () => {
    const data = dataOf(
      await open(kitOf([{ authorOutcome: 'completed_passed' }])),
    );

    expect(data).toEqual({
      index: 0,
      total: 1,
      review: {
        occasion: {
          context: 'stream_fate',
          stream: STREAM_TITLE,
          mentor: NAMES[MENTOR],
          studiedFrom: AT,
          settledAt: SETTLED,
        },
        writtenAt: AT,
        author: {
          name: NAMES[SUBJECT],
          role: 'student',
          status: 'completed_passed',
        },
        recipient: { name: NAMES[MENTOR], role: 'mentor' },
        text: 'Отзыв номер 1, текст вымышленный.',
      },
    });
  });

  test('ментор о субъекте: у автора статуса нет, у адресата — исход кампании', async () => {
    const review = dataOf(await open(kitOf([MENTOR_TO_SUBJECT]))).review;

    expect(review?.author).toEqual({ name: NAMES[MENTOR], role: 'mentor' });
    expect(review?.recipient).toEqual({
      name: NAMES[SUBJECT],
      role: 'student',
      status: 'completed_passed',
    });
  });

  test.each([
    ['active', false, 'studying'],
    ['enrolled', false, 'never_started'],
    ['advanced', false, 'completed_passed'],
    ['not_advanced', false, 'completed_not_passed'],
    ['abandoned', false, 'dropped'],
    ['abandoned', true, 'never_started'],
  ] as const)(
    'одногруппник в статусе %s (не начинал: %s) — статус адресата %s',
    async (status, neverStarted, expected) => {
      const kit = kitOf(
        [SUBJECT_TO_PEER],
        [{ userId: PEER_A, status, neverStarted }],
      );

      const review = dataOf(await open(kit)).review;

      expect(review?.recipient).toEqual({
        name: NAMES[PEER_A],
        role: 'student',
        status: expected,
      });
    },
  );

  test('одногруппника нет в составе потока — статуса нет', async () => {
    const review = dataOf(await open(kitOf([SUBJECT_TO_PEER], []))).review;

    expect(review?.recipient).toEqual({ name: NAMES[PEER_A], role: 'student' });
  });

  test('итог раньше старта потока — срок учёбы без начала', async () => {
    const kit = kitOf([SUBJECT_TO_MENTOR], DEFAULT_MEMBERS, undefined, AT - 1);

    const occasion = dataOf(await open(kit)).review?.occasion;

    expect(occasion?.studiedFrom).toBeUndefined();
    expect(occasion?.settledAt).toBe(AT - 1);
  });

  test('профиля ментора нет — в поводе ментор без имени', async () => {
    const world = new ReviewWorld();
    world.names.delete(MENTOR);

    const occasion = dataOf(
      await open(kitOf([SUBJECT_TO_PEER], DEFAULT_MEMBERS, world)),
    ).review?.occasion;

    expect(occasion?.mentor).toBeUndefined();
    expect(occasion?.stream).toBe(STREAM_TITLE);
  });

  test('профилей нет — имён нет, кампании нет — повода нет', async () => {
    const world = new ReviewWorld();
    world.names.clear();
    const kit = kitOf([SUBJECT_TO_MENTOR], DEFAULT_MEMBERS, world);
    kit.ucs.answer(GetReviewOccasionsUcDef, ok({ occasions: [] }));

    const review = dataOf(await open(kit)).review;

    expect(review?.occasion).toBeUndefined();
    expect(review?.author).toEqual({
      role: 'student',
      status: 'completed_passed',
    });
    expect(review?.recipient).toEqual({ role: 'mentor' });
  });
});

describe('отзывы потока — порядок и номер', () => {
  const three = [
    { minute: 1 },
    { ...SUBJECT_TO_PEER, minute: 3 },
    { ...MENTOR_TO_SUBJECT, minute: 2 },
  ];

  test('новые сверху: номер 0 — самый поздний отзыв, число — все отзывы', async () => {
    const kit = kitOf(three);

    const texts = await Promise.all(
      [0, 1, 2].map(async (page) => dataOf(await open(kit, page)).review?.text),
    );

    expect(texts).toEqual([
      'Отзыв номер 2, текст вымышленный.',
      'Отзыв номер 3, текст вымышленный.',
      'Отзыв номер 1, текст вымышленный.',
    ]);
    expect(dataOf(await open(kit)).total).toBe(3);
  });

  test('номер за концом — последняя карточка, номер фактический', async () => {
    const data = dataOf(await open(kitOf(three), 99));

    expect(data.index).toBe(2);
    expect(data.review?.text).toBe('Отзыв номер 1, текст вымышленный.');
  });

  test('reviewId — карточка этого отзыва, номер — её место', async () => {
    const data = dataOf(await open(kitOf(three), 0, { reviewId: reviewId(1) }));

    expect(data.index).toBe(2);
    expect(data.review?.text).toBe('Отзыв номер 1, текст вымышленный.');
  });

  test('неизвестный reviewId — карточка по номеру', async () => {
    const data = dataOf(
      await open(kitOf(three), 1, { reviewId: reviewId(99) }),
    );

    expect(data.index).toBe(1);
  });
});

describe('отзывы потока — листание и переход к потоку', () => {
  const three = () => kitOf([{}, {}, {}]);

  test('первая из трёх — «След.» и «К потоку»', async () => {
    expect(available(await open(three(), 0))).toEqual(['next', 'toStream']);
  });

  test('средняя из трёх — «Пред.», «След.» и «К потоку»', async () => {
    expect(available(await open(three(), 1))).toEqual([
      'next',
      'prev',
      'toStream',
    ]);
  });

  test('последняя из трёх — «Пред.» и «К потоку»', async () => {
    expect(available(await open(three(), 2))).toEqual(['prev', 'toStream']);
  });

  test('«След.» — moved на тот же поток и номер + 1', async () => {
    const screen = await open(three(), 1);

    const outcome = await screen.act({ action: 'next', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN, params: { streamId: STREAM_1, page: 2 } },
    });
  });

  test('«Пред.» от карточки по reviewId — moved по фактическому номеру, без reviewId', async () => {
    const screen = await open(three(), 0, { reviewId: reviewId(1) });

    const outcome = await screen.act({ action: 'prev', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN, params: { streamId: STREAM_1, page: 1 } },
    });
  });

  test('«К потоку» — moved на карточку потока из адреса', async () => {
    const screen = await open(three(), 1);

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({
      kind: 'moved',
      address: {
        screen: 'openSchoolUi/streams/streamCard',
        params: { streamId: STREAM_1 },
      },
    });
  });
});
