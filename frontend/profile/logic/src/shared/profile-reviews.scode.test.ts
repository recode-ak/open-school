import { describe, expect, test } from 'bun:test';
import {
  GetReviewOccasionsUcDef,
  ListReviewsAboutUcDef,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ProfileReviewsScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import type { DataOf, ScreenInstance } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  campaignIdOf,
  movedTo,
  OWNER,
  ProfileWorld,
  refuse,
  reviewOf,
  SETTLED_AT,
  STREAM_START,
  streamIdOf,
  subjectContext,
  VIEWER,
} from '../profile-world.test-kit';

// Код экрана «Отзывы»: отзывы о человеке `userId` по потоку `streamId` и роли
// `role` — всегда `listReviewsAbout` с этими тремя полями, для любого
// читателя (свои и чужие — один путь); список новые сверху, как его отдаёт
// домен. Показан один отзыв: номер больше последнего — последний. Повод,
// потоки и имена читаются только для показанного отзыва. Поток (`getStream`)
// декоративен, остальные чтения — отказ экрана. Листание — `prev`/`next` на
// тот же экран с теми же `userId`, `streamId`, `role`. Тексты и ряд листания —
// `profile-reviews.view.test.ts`.

const trace = requestTrace('r-act');

type Data = DataOf<typeof ProfileReviewsScreenDef>;

/** Поток, роль и человек адреса: отзывы студентов о менторе потока. */
const STREAM = streamIdOf(1);

type Params = {
  readonly userId: string;
  readonly streamId: string;
  readonly role: 'student' | 'mentor';
  readonly page: number;
};

const addressOf = (page: number, role: Params['role'] = 'mentor'): Params => ({
  userId: OWNER,
  streamId: STREAM,
  role,
  page,
});

/** Три отзыва о человеке в порядке домена: новые сверху. */
const THREE = [reviewOf(3), reviewOf(2), reviewOf(1)];

const worldOf = (reviews = THREE) =>
  new ProfileWorld().withReviewsAbout(reviews);

/** Открыть экран глазами `subject`: адрес — `params`. */
const open = (kit: RuntimeKit, subject: string, params: Params) =>
  kit.runtime.open(
    ProfileReviewsScreenDef.at(params),
    RuntimeKit.options(subjectContext(subject)),
  );

const other = (kit: RuntimeKit, page = 0) => open(kit, VIEWER, addressOf(page));

const dataOf = (screen: ScreenInstance): Data => screen.view().data as Data;

const available = (screen: ScreenInstance) =>
  screen
    .view()
    .actions.filter((action) => action.availability.kind === 'available')
    .map((action) => action.name)
    .sort();

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('«Отзывы» — что читается', () => {
  test.each([
    ['читатель — сам человек', OWNER, 'mentor'],
    ['читатель — другой', VIEWER, 'mentor'],
    ['роль студента', VIEWER, 'student'],
  ] as const)(
    '%s: один listReviewsAbout по userId, потоку и роли',
    async (_title, subject, role) => {
      const kit = worldOf().kit();

      await open(kit, subject, addressOf(0, role));

      expect(
        callsOf(kit, ListReviewsAboutUcDef.name).map((c) => c.input),
      ).toEqual([{ userId: OWNER, scopeId: STREAM, role }]);
    },
  );
});

describe('«Отзывы» — показанный отзыв', () => {
  test.each([
    ['первая страница', 0, 0, 'Отзыв номер 3'],
    ['вторая страница', 1, 1, 'Отзыв номер 2'],
    ['номер больше последнего — последний', 7, 2, 'Отзыв номер 1'],
  ] as const)('%s: index %p, текст «%s»', async (_title, page, index, text) => {
    const screen = await other(worldOf().kit(), page);

    expect(dataOf(screen)).toMatchObject({ index, total: 3 });
    expect(dataOf(screen).review?.text).toBe(text);
  });

  test('повод, поток и имена читаются только для показанного отзыва', async () => {
    const kit = worldOf().kit();

    await other(kit, 1);

    expect(
      callsOf(kit, GetReviewOccasionsUcDef.name).map((c) => c.input),
    ).toEqual([{ campaignIds: [campaignIdOf(2)] }]);
    expect(callsOf(kit, 'getStream').map((c) => c.input)).toEqual([
      { streamId: streamIdOf(2) },
    ]);
    expect(callsOf(kit, GetUsersByIdsUcDef.name)).toHaveLength(1);
  });

  test('карточка собрана из отзыва, повода, имён и потока', async () => {
    const screen = await other(worldOf([reviewOf(1)]).kit());

    expect(dataOf(screen).review).toStrictEqual({
      occasion: {
        context: 'stream_fate',
        stream: 'JS Core — Поток 1',
        mentor: 'Алексей Ментор',
        studiedFrom: STREAM_START,
        settledAt: SETTLED_AT,
      },
      writtenAt: reviewOf(1).createdAt,
      author: {
        name: 'Иван Студент',
        role: 'student',
        status: 'completed_passed',
      },
      recipient: { name: 'Марина Иванова', role: 'mentor' },
      text: 'Отзыв номер 1',
    });
  });
});

describe('«Отзывы» — пусто', () => {
  test('отзыва нет: одно чтение списка, ни повода, ни имён, ни потока', async () => {
    const kit = worldOf([]).kit();

    const screen = await other(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).toMatchObject({ index: 0, total: 0 });
    expect(Object.keys(dataOf(screen))).not.toContain('review');
    for (const uc of ['getReviewOccasions', 'getUsersByIds', 'getStream']) {
      expect(callsOf(kit, uc)).toEqual([]);
    }
  });
});

describe('«Отзывы» — поток', () => {
  test('поток не найден — экран готов, карточка без названия потока и начала учёбы', async () => {
    const kit = worldOf([reviewOf(1)])
      .withStream(undefined)
      .kit();

    const screen = await other(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).review?.occasion).toStrictEqual({
      context: 'stream_fate',
      mentor: 'Алексей Ментор',
      settledAt: SETTLED_AT,
    });
    expect(kit.faults).toEqual([]);
  });
});

describe('«Отзывы» — polis молчит', () => {
  test('карточка показана, поток назван неполученным', async () => {
    const kit = worldOf([reviewOf(1)]).kit();
    kit.ucs.answer(
      GetStreamUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await other(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).review?.occasion).toStrictEqual({
      context: 'stream_fate',
      streamSilent: true,
      mentor: 'Алексей Ментор',
      settledAt: SETTLED_AT,
    });
  });
});

describe('«Отзывы» — отказ чтения', () => {
  test.each([
    ['listReviewsAbout', ListReviewsAboutUcDef],
    ['getReviewOccasions', GetReviewOccasionsUcDef],
    ['getUsersByIds', GetUsersByIdsUcDef],
  ] as const)('отказ %s — отказ экрана', async (_name, def) => {
    const kit = worldOf().kit();
    kit.ucs.answer(def, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await other(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVER_INTERNAL' },
    });
  });
});

describe('«Отзывы» — листание', () => {
  test.each([
    ['единственный отзыв', [reviewOf(1)], 0, []],
    ['первый из трёх', THREE, 0, ['next']],
    ['средний из трёх', THREE, 1, ['next', 'prev']],
    ['последний из трёх', THREE, 2, ['prev']],
    ['отзывов нет', [], 0, []],
  ] as const)('%s: доступны %p', async (_title, reviews, page, names) => {
    const screen = await other(worldOf([...reviews]).kit(), page);

    expect(available(screen)).toEqual([...names]);
  });

  test.each([
    ['next', 2],
    ['prev', 0],
  ] as const)(
    'вторая из трёх: «%s» — на страницу %p с теми же userId, streamId и role',
    async (action, page) => {
      const screen = await other(worldOf().kit(), 1);

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toEqual(movedTo('profileReviews', addressOf(page)));
    },
  );

  test('роль студента сохраняется при листании', async () => {
    const screen = await open(worldOf().kit(), VIEWER, addressOf(1, 'student'));

    const outcome = await screen.act({ action: 'next', revision: 1, trace });

    expect(outcome).toEqual(movedTo('profileReviews', addressOf(2, 'student')));
  });

  test('номер больше последнего — «Пред.» листает от фактического номера', async () => {
    const screen = await other(worldOf().kit(), 7);

    const outcome = await screen.act({ action: 'prev', revision: 1, trace });

    expect(outcome).toEqual(movedTo('profileReviews', addressOf(1)));
  });
});
