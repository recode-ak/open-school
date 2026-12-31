import { describe, expect, test } from 'bun:test';
import { SayOwnReviewWordUcDef } from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { ReviewOwnWordScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  PEER_A,
  refuse,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-people.test-kit';
import { CLOSES_AT, optionsOf, silent } from '../peer-review-rounds.test-kit';
import {
  day,
  openRoundOf,
  past,
  ROUND,
  reviewedKit,
  roundOf,
} from '../shared/reviewed-round.test-kit';

// «Ответить»: один ответ на все отзывы круга о человеке.

const trace = requestTrace('r-act');
const { notes: NOTES } = ReviewOwnWordScreenDef;
const TEXT = 'Проект я доделал после потока';

const open = async (kit: RuntimeKit, uuid = SUBJECT) => {
  const screen = await kit.runtime.open(
    ReviewOwnWordScreenDef.at({ roundId: ROUND }),
    optionsOf(uuid),
  );
  expect(screen.view().status).toBe('ready');
  return screen;
};
type Opened = Awaited<ReturnType<typeof open>>;
const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof ReviewOwnWordScreenDef>;
const actionsOf = (screen: Opened) =>
  screen.view().actions.map(({ name }) => name);
const write = (screen: Opened, text = TEXT) =>
  screen.act({ action: 'write', input: { text }, revision: 1, trace });
const sentIn = (kit: RuntimeKit, name: string) =>
  kit.ucs.calls.filter(({ uc }) => uc === name).map(({ input }) => input);

describe('ответ на отзывы — данные', () => {
  test('обо мне сказали, ответа ещё нет — пишут', async () => {
    const screen = await open(reviewedKit(roundOf));

    expect(dataOf(screen)).toEqual({
      ...{ status: 'ready', streamId: STREAM_1, title: STREAM_TITLE },
    });
    expect(actionsOf(screen)).toEqual(['write', 'toReviews']);
  });

  test('ответ стоит — показан, его редактируют', async () => {
    const own = { text: 'Спасибо', at: day(1) };
    const screen = await open(reviewedKit(() => roundOf({}, own)));

    expect(dataOf(screen).currentText).toBe('Спасибо');
    expect(actionsOf(screen)).toEqual(['write', 'toReviews']);
  });

  test('ответ стёрли в polis — для школы его нет, пишут заново', async () => {
    const own = { at: day(1), erasedAt: day(2) };
    const screen = await open(reviewedKit(() => roundOf({}, own)));

    expect(dataOf(screen)).not.toHaveProperty('currentText');
    expect(actionsOf(screen)).toEqual(['write', 'toReviews']);
  });

  test('отзыв обо мне стёрли в polis — ответить всё равно можно', async () => {
    const taken = { said: [], previous: [past('Молодец', day(1))] };
    const screen = await open(reviewedKit(() => roundOf(taken)));

    expect(actionsOf(screen)).toEqual(['write', 'toReviews']);
  });

  test.each([
    ['посторонний', PEER_A],
    ['автор отзыва', MENTOR],
  ])('%s: о нём здесь не сказано — писать некуда', async (_, uuid) => {
    const screen = await open(reviewedKit(roundOf), uuid);

    expect(dataOf(screen).status).toBe('nothing');
    expect(actionsOf(screen)).toEqual(['toReviews']);
  });

  test('круг открыт — позже; круг не про отзывы — кнопка прежняя', async () => {
    const early = await open(reviewedKit(openRoundOf));
    const wish = await open(
      reviewedKit(() => ({ ...roundOf(), app: 'polis' })),
    );

    expect(dataOf(early)).toEqual({
      ...{ status: 'early', streamId: STREAM_1, closesAt: CLOSES_AT },
    });
    expect(actionsOf(early)).toEqual(['toReviews']);
    expect(dataOf(wish)).toEqual({ status: 'missing' });
    expect(actionsOf(wish)).toEqual([]);
  });
});

describe('ответ на отзывы — действия', () => {
  test('ответ уходит в круг без пробелов по краям, экран говорит об этом', async () => {
    const kit = reviewedKit(roundOf);

    const res = await write(await open(kit), `  ${TEXT} `);

    expect(sentIn(kit, SayOwnReviewWordUcDef.name)).toEqual([
      { roundId: ROUND, text: TEXT },
    ]);
    expect(res).toMatchObject({ kind: 'stayed', note: NOTES.said.label });
  });

  test('пустое не уходит', async () => {
    const kit = reviewedKit(roundOf);

    await write(await open(kit), '   ');

    expect(sentIn(kit, SayOwnReviewWordUcDef.name)).toEqual([]);
  });

  test.each([
    ['polis молчит', silent],
    ['не хватило места', () => refuse(AnswerErrors.TOO_LONG.make())],
  ])('%s — отказ на форме: текст цел', async (_, refusal) => {
    const kit = reviewedKit(roundOf);
    const screen = await open(kit);
    kit.ucs.answer(SayOwnReviewWordUcDef, refusal);

    expect(await write(screen)).toMatchObject({ kind: 'refused' });
  });

  test('polis отказал: о человеке здесь не сказано — говорим, что не записано', async () => {
    const kit = reviewedKit(roundOf);
    kit.ucs.answer(SayOwnReviewWordUcDef, () =>
      refuse(RoundErrors.NOTHING_ABOUT_YOU.make()),
    );

    expect(await write(await open(kit))).toMatchObject({
      note: NOTES.refused.label,
    });
  });
});
