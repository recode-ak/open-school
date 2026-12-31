import { describe, expect, test } from 'bun:test';
import {
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { WholeReviewScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
  refuse,
  STREAM_1,
  SUBJECT,
} from '../peer-review-people.test-kit';
import { askedId, optionsOf, silent } from '../peer-review-rounds.test-kit';
import {
  ASKED,
  day,
  openRoundOf,
  past,
  ROUND,
  reviewedKit,
  roundOf,
} from '../shared/reviewed-round.test-kit';

// «Целиком»: отзыв, а за ним ответ на него.

const open = async (
  kit: RuntimeKit,
  page = 0,
  over: { askedId?: string; personId?: string } = {},
) => {
  const screen = await kit.runtime.open(
    WholeReviewScreenDef.at({
      ...{ roundId: ROUND, askedId: ASKED, personId: SUBJECT, page },
      ...over,
    }),
    optionsOf(PEER_A),
  );
  expect(screen.view().status).toBe('ready');
  return {
    data: screen.view().data as DataOf<typeof WholeReviewScreenDef>,
    actions: screen.view().actions.map(({ name }) => name),
  };
};

const OWN_WORD = { text: 'Спасибо', at: day(3) };
const MISSING = { status: 'missing' as const, index: 0, total: 0 };

describe('отзыв целиком', () => {
  test('кто о ком и нынешний текст; прежнего школа не показывает', async () => {
    const kit = reviewedKit(() =>
      roundOf({ previous: [past('Старался', day(2))], revisedAt: day(2) }),
    );

    const { data, actions } = await open(kit);

    expect(data).toMatchObject({
      ...{ status: 'shown', streamId: STREAM_1, index: 0, total: 1 },
      ...{ author: NAMES[MENTOR], recipient: NAMES[SUBJECT] },
      entry: { kind: 'review', text: 'Молодец' },
    });
    expect(actions).toEqual(['toReviews']);
  });

  test('ответ на отзыв — второй страницей; номер за концом — последняя', async () => {
    const kit = reviewedKit(() => roundOf({}, OWN_WORD));

    expect((await open(kit)).actions).toEqual(['next', 'toReviews']);
    const last = await open(kit, 9);
    expect(last.data).toMatchObject({
      ...{ index: 1, total: 2, entry: { kind: 'ownWord', ...OWN_WORD } },
    });
    expect(last.actions).toEqual(['prev', 'toReviews']);
  });

  test('отзыв или ответ стёрли в polis — для школы их нет', async () => {
    const gone = { said: [], previous: [past('Старался', day(2))] };
    const erased = { at: day(1), erasedAt: day(2) };

    const review = await open(reviewedKit(() => roundOf(gone, OWN_WORD)));
    const ownWord = await open(reviewedKit(() => roundOf({}, erased)));

    expect(review.data).toEqual(MISSING);
    expect(ownWord.data.total).toBe(1);
  });

  test('круга, ответа или круга про отзывы нет, круг открыт — кнопка прежняя', async () => {
    const gone = reviewedKit(roundOf);
    gone.ucs.answer(GetRoundUcDef, () =>
      refuse(RoundErrors.NOT_FOUND.make({ roundId: ROUND })),
    );
    const wish = reviewedKit(() => ({ ...roundOf(), app: 'polis' }));
    const other = { askedId: askedId(7) };

    expect((await open(gone)).data).toEqual(MISSING);
    expect((await open(wish)).data).toEqual(MISSING);
    expect((await open(reviewedKit(openRoundOf))).data).toEqual(MISSING);
    expect((await open(reviewedKit(roundOf), 0, other)).data).toEqual(MISSING);
  });

  test('имена молчат — текст всё равно виден', async () => {
    const kit = reviewedKit(roundOf);
    kit.ucs.answer(GetUsersByIdsUcDef, silent);

    const { data } = await open(kit);

    expect(data.entry?.text).toBe('Молодец');
    expect(data).not.toHaveProperty('author');
  });
});
