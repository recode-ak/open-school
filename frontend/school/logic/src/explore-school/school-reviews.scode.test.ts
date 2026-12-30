import { describe, expect, test } from 'bun:test';
import {
  GetReviewOccasionsUcDef,
  ListScopeReviewsUcDef,
} from '@o-scl/domain/peer-review/contract';
import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { userOf, usersFound } from '@o-scl/fe-app/testing';
import { SchoolReviewsScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import type { ScreenInstance } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { SCHOOL_FACTS } from '../school-facts.test-kit';
import { SchoolTestSet } from '../school-test-set.test-kit';

// Код отзывов о школе: каждая страница читает потоки школы, отзывы
// студентов о менторах, повод и имена людей показанной карточки (общая
// карточка отзыва `ReviewCard`); новые сверху; `page` — параметр адреса,
// больше последней — последняя; отказ чтения экран только пробрасывает
// (`return err`, тип не даёт забыть проверку). Листание — `prev`/`next`, возврат в
// хаб — автокнопка «Назад» беседы (D-UI-108), своего действия у экрана нет.

const REVIEWS_ID = 'openSchoolUi/school/schoolReviews';
const trace = requestTrace('r-act');

const STREAM_1 = '11111111-1111-4111-8111-111111111111';
const STREAM_2 = '22222222-2222-4222-8222-222222222222';
const MENTOR_1 = '33333333-3333-4333-8333-333333333333';
const STUDENT_1 = '44444444-4444-4444-8444-444444444444';
const MENTOR_2 = '55555555-5555-4555-8555-555555555555';
const STUDENT_2 = '66666666-6666-4666-8666-666666666666';

/** Старт потоков: 01.08.2026. */
const STARTED = Date.UTC(2026, 7, 1, 4, 0);

/** Поток школы в ответе `listStreams`: полная запись, как отдаёт домен. */
const streamOf = (uuid: string, title: string) => ({
  uuid,
  polisId: streamPolisOf(uuid),
  schoolId: SCHOOL_FACTS.id,
  mentorId: MENTOR_1,
  moduleId: '77777777-7777-4777-8777-777777777777',
  title,
  description: `Описание: ${title}`,
  startDate: STARTED,
  status: 'completed' as const,
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  createdAt: STARTED,
  updatedAt: STARTED,
  version: 1,
});

const STREAMS = [
  streamOf(STREAM_1, 'JS Core — Поток 1'),
  streamOf(STREAM_2, 'JS Core — Поток 2'),
];

const NAMES: Record<string, string> = {
  [MENTOR_1]: 'Алексей Ментор',
  [STUDENT_1]: 'Иван Студент',
  [MENTOR_2]: 'Мария Ментор',
  [STUDENT_2]: 'Олег Студент',
};

/** Итог авторов — открытие кампаний; отзывы пишутся в следующие дни. */
const AT = Date.UTC(2026, 8, 20, 10, 0);

/** Идентификатор по виду и номеру. */
const idOf = (kind: string, i: number) =>
  `00000000-0000-4000-8000-${kind.padStart(8, '0')}${String(i).padStart(4, '0')}`;

/** Кампания отзыва номер `i`. */
const campaignOf = (i: number) => idOf('c', i);

/** Отзыв студента о менторе в потоке `scopeId`. */
const review = (i: number, authorId: string, scopeId = STREAM_1) => ({
  reviewId: idOf('a', i),
  scopeId,
  campaignId: campaignOf(i),
  authorId,
  direction: 'student_mentor' as const,
  authorOutcome: 'completed_passed' as const,
  text: `Отзыв номер ${i}`,
  createdAt: AT + i * 86_400_000,
});

type Group = {
  readonly recipientId: string;
  readonly reviews: ReturnType<typeof review>[];
};

/** Три отзыва одному ментору — листание 1/3, 2/3, 3/3. */
const THREE: readonly Group[] = [
  {
    recipientId: MENTOR_1,
    reviews: [review(1, STUDENT_1), review(2, STUDENT_1), review(3, STUDENT_1)],
  },
];

/**
 * Исполнитель с ответами четырёх UC; `names` — известные профили; повод —
 * итог автора (`AT`), ментор кампании — адресат группы.
 */
const kitOf = (
  groups: readonly Group[] = THREE,
  opts: { streams?: typeof STREAMS; names?: Record<string, string> } = {},
) => {
  const kit = new RuntimeKit(SchoolTestSet.codes(SCHOOL_FACTS));
  const names = opts.names ?? NAMES;
  kit.ucs
    .answer(ListStreamsUcDef, ok(opts.streams ?? STREAMS))
    .answer(ListScopeReviewsUcDef, (call) =>
      ok({
        scopeIds: (call.input as { scopeIds: string[] }).scopeIds,
        recipients: [...groups],
      }),
    )
    .answer(GetReviewOccasionsUcDef, (call) => {
      const reviews = groups.flatMap((group) =>
        group.reviews.map((r) => ({ ...r, mentorId: group.recipientId })),
      );
      return ok({
        occasions: (call.input as { campaignIds: string[] }).campaignIds
          .map((id) => reviews.find((r) => r.campaignId === id))
          .filter((r) => r !== undefined)
          .map((r) => ({
            campaignId: r.campaignId,
            context: 'stream_fate',
            scopeId: r.scopeId,
            subjectId: r.authorId,
            subjectOutcome: 'completed_passed',
            mentorId: r.mentorId,
            openedAt: AT,
          })),
      });
    })
    .answer(GetUsersByIdsUcDef, (call) =>
      usersFound(
        ...(call.input as { userIds: string[] }).userIds.flatMap((id) => {
          const name = names[id];
          return name === undefined
            ? []
            : [userOf({ uuid: id, name, createdAt: STARTED })];
        }),
      ),
    );
  return kit;
};

const openPage = (kit: RuntimeKit, page: number) =>
  kit.runtime.open(SchoolReviewsScreenDef.at({ page }), RuntimeKit.options());

const available = (instance: ScreenInstance) =>
  instance
    .view()
    .actions.filter((action) => action.availability.kind === 'available')
    .map((action) => action.name)
    .sort();

describe('отзывы о школе — чтения', () => {
  test('отзывов нет — пусто, вызовы listStreams по школе и listScopeReviews по её потокам', async () => {
    const kit = kitOf([]);

    const view = (await openPage(kit, 0)).view();

    expect(view.status).toBe('ready');
    expect(view.data).toEqual({ index: 0, total: 0 });
    expect(kit.ucs.calls).toEqual([
      {
        module: 'stream',
        uc: 'listStreams',
        input: { schoolId: SCHOOL_FACTS.id },
        requestId: 'r-open',
      },
      {
        module: 'peer-review',
        uc: 'listScopeReviews',
        input: {
          scopeIds: [STREAM_1, STREAM_2],
          filter: { direction: 'student_mentor' },
        },
        requestId: 'r-open',
      },
    ]);
  });

  test('потоков у школы нет — пусто, listScopeReviews не вызывается', async () => {
    const kit = kitOf(THREE, { streams: [] });

    const view = (await openPage(kit, 0)).view();

    expect(view.status).toBe('ready');
    expect(view.data).toEqual({ index: 0, total: 0 });
    expect(kit.ucs.names()).toEqual(['listStreams']);
  });

  test('одна карточка — повод с потоком, ментором и сроком учёбы, дата, автор с исходом, ментор и текст', async () => {
    const kit = kitOf([
      { recipientId: MENTOR_1, reviews: [review(1, STUDENT_1)] },
    ]);

    const view = (await openPage(kit, 0)).view();

    expect(view.status).toBe('ready');
    expect(view.data).toEqual({
      review: {
        occasion: {
          context: 'stream_fate',
          stream: 'JS Core — Поток 1',
          mentor: 'Алексей Ментор',
          studiedFrom: STARTED,
          settledAt: AT,
        },
        writtenAt: AT + 86_400_000,
        author: {
          name: 'Иван Студент',
          role: 'student',
          status: 'completed_passed',
        },
        recipient: { name: 'Алексей Ментор', role: 'mentor' },
        text: 'Отзыв номер 1',
      },
      index: 0,
      total: 1,
    });
    expect(
      kit.ucs.calls.find((call) => call.uc === 'getReviewOccasions')?.input,
    ).toEqual({ campaignIds: [campaignOf(1)] });
  });

  test('getUsersByIds — только автор и ментор показанной карточки', async () => {
    const kit = kitOf([
      { recipientId: MENTOR_1, reviews: [review(1, STUDENT_1)] },
      { recipientId: MENTOR_2, reviews: [review(2, STUDENT_2, STREAM_2)] },
    ]);

    await openPage(kit, 0);

    const users = kit.ucs.calls.filter((call) => call.uc === 'getUsersByIds');
    expect(users).toEqual([
      {
        module: 'user',
        uc: 'getUsersByIds',
        input: { userIds: [STUDENT_2, MENTOR_2] },
        requestId: 'r-open',
      },
    ]);
  });

  test('порядок карточек — новые сверху, по всем менторам', async () => {
    const kit = kitOf([
      { recipientId: MENTOR_1, reviews: [review(1, STUDENT_1)] },
      { recipientId: MENTOR_2, reviews: [review(2, STUDENT_2, STREAM_2)] },
    ]);

    const first = (await openPage(kit, 0)).view().data;
    const second = (await openPage(kit, 1)).view().data;

    expect(first).toEqual(
      expect.objectContaining({
        review: expect.objectContaining({
          occasion: expect.objectContaining({ stream: 'JS Core — Поток 2' }),
          text: 'Отзыв номер 2',
        }),
        index: 0,
        total: 2,
      }),
    );
    expect(second).toEqual(
      expect.objectContaining({
        review: expect.objectContaining({ text: 'Отзыв номер 1' }),
        index: 1,
      }),
    );
  });

  test('неизвестные имена — полей name и mentor нет', async () => {
    const kit = kitOf(
      [{ recipientId: MENTOR_1, reviews: [review(1, STUDENT_1)] }],
      {
        names: {},
      },
    );

    const view = (await openPage(kit, 0)).view();
    const card = (view.data as { review?: Record<string, unknown> }).review;

    expect(view.status).toBe('ready');
    expect(card).toStrictEqual({
      occasion: {
        context: 'stream_fate',
        stream: 'JS Core — Поток 1',
        studiedFrom: STARTED,
        settledAt: AT,
      },
      writtenAt: AT + 86_400_000,
      author: { role: 'student', status: 'completed_passed' },
      recipient: { role: 'mentor' },
      text: 'Отзыв номер 1',
    });
  });

  test('номер страницы больше последней — последняя карточка, index фактический', async () => {
    const kit = kitOf();

    const view = (await openPage(kit, 7)).view();

    expect(view.data).toEqual(expect.objectContaining({ index: 2, total: 3 }));
    expect((view.data as { review?: { text: string } }).review?.text).toBe(
      'Отзыв номер 1',
    );
  });

  test('каждая страница читает заново: повторное открытие — повторные вызовы UC', async () => {
    const kit = kitOf();

    await openPage(kit, 0);
    await openPage(kit, 1);

    expect(
      kit.ucs.names().filter((name) => name === 'listScopeReviews'),
    ).toEqual(['listScopeReviews', 'listScopeReviews']);
  });
});

describe('отзывы о школе — листание', () => {
  test('одна карточка — «Пред.» и «След.» недоступны, доступных действий нет', async () => {
    const kit = kitOf([
      { recipientId: MENTOR_1, reviews: [review(1, STUDENT_1)] },
    ]);

    expect(available(await openPage(kit, 0))).toEqual([]);
  });

  test('первая из трёх — «След.» доступно, «Пред.» нет', async () => {
    expect(available(await openPage(kitOf(), 0))).toEqual(['next']);
  });

  test('средняя из трёх — доступны «Пред.» и «След.»', async () => {
    expect(available(await openPage(kitOf(), 1))).toEqual(['next', 'prev']);
  });

  test('последняя из трёх — «Пред.» доступно, «След.» нет', async () => {
    expect(available(await openPage(kitOf(), 2))).toEqual(['prev']);
  });

  test('«След.» — moved на страницу + 1', async () => {
    const reviews = await openPage(kitOf(), 1);

    const outcome = await reviews.act({ action: 'next', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: REVIEWS_ID, params: { page: 2 } },
    });
  });

  test('«Пред.» — moved на страницу − 1', async () => {
    const reviews = await openPage(kitOf(), 1);

    const outcome = await reviews.act({ action: 'prev', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: REVIEWS_ID, params: { page: 0 } },
    });
  });

  test('номер больше последней — «Пред.» листает от фактического номера', async () => {
    const reviews = await openPage(kitOf(), 7);

    const outcome = await reviews.act({ action: 'prev', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: REVIEWS_ID, params: { page: 1 } },
    });
  });
});
