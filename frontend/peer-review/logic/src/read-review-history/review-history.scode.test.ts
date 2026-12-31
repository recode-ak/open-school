import { describe, expect, test } from 'bun:test';
import {
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { REVIEW_WHOLE_ON_CARD, ReviewHistoryScreenDef } from '@o-scl/ui';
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
import {
  askedId,
  CLOSES_AT,
  optionsOf,
  silent,
} from '../peer-review-rounds.test-kit';
import {
  ASKED,
  day,
  openRoundOf,
  PLACE,
  past,
  pastKit,
  ROUND,
  roundOf,
} from '../shared/review-past.test-kit';

// «Прежний текст»: что автор и тот, о ком сказано, говорили раньше.

const open = async (
  kit: RuntimeKit,
  page = 0,
  over: { askedId?: string; personId?: string } = {},
) => {
  const screen = await kit.runtime.open(
    ReviewHistoryScreenDef.at({
      ...{ roundId: ROUND, askedId: ASKED, personId: SUBJECT, page },
      ...over,
    }),
    optionsOf(PEER_A),
  );
  expect(screen.view().status).toBe('ready');
  return {
    data: screen.view().data as DataOf<typeof ReviewHistoryScreenDef>,
    actions: screen.view().actions.map(({ name }) => name),
  };
};

describe('прежний текст', () => {
  test('исправленный отзыв: кто о ком, прежний текст и до какого дня', async () => {
    const kit = pastKit(() =>
      roundOf({ previous: [past('Старался', day(2))], revisedAt: day(2) }),
    );

    expect((await open(kit)).data).toEqual({
      ...{ status: 'shown', streamId: STREAM_1, index: 0, total: 1 },
      ...{ author: NAMES[MENTOR], recipient: NAMES[SUBJECT] },
      entry: { kind: 'review', text: 'Старался', until: day(2) },
    });
  });

  test('сначала своё слово, каким оно стоит сейчас, дальше прежнее — новое выше', async () => {
    const kit = pastKit(() =>
      roundOf(
        { previous: [past('Первый', day(1)), past('Второй', day(4), true)] },
        {
          ...{ text: 'Спасибо', at: day(3) },
          previous: [{ text: 'Не согласен', at: day(2), until: day(3) }],
        },
      ),
    );

    const entries = [];
    for (const page of [0, 1, 2, 3]) {
      entries.push((await open(kit, page)).data.entry);
    }

    expect(entries).toEqual([
      { kind: 'ownWord', text: 'Спасибо', at: day(3) },
      { kind: 'review', text: 'Второй', until: day(4), erased: true },
      { kind: 'ownWord', text: 'Не согласен', until: day(3) },
      { kind: 'review', text: 'Первый', until: day(1) },
    ]);
  });

  test('длинный отзыв карточка могла обрезать — целиком он первой страницей', async () => {
    const entriesOf = async (length: number) => {
      const words = 'с'.repeat(length);
      const said = [{ ...PLACE, said: { words }, at: day(1) }];
      const kit = pastKit(() =>
        roundOf({ said }, { text: 'Спасибо', at: day(3) }),
      );
      const { data } = await open(kit);
      return { total: data.total, first: data.entry };
    };

    expect(await entriesOf(REVIEW_WHOLE_ON_CARD + 1)).toEqual({
      total: 2,
      first: {
        ...{ kind: 'review', at: day(1) },
        text: 'с'.repeat(REVIEW_WHOLE_ON_CARD + 1),
      },
    });
    expect(await entriesOf(REVIEW_WHOLE_ON_CARD)).toEqual({
      total: 1,
      first: { kind: 'ownWord', text: 'Спасибо', at: day(3) },
    });
  });

  test('отзыв сняли по одному: polis отметки не ставит — «снят» у последнего, а у исправленного до него нет', async () => {
    const kit = pastKit(() =>
      roundOf({
        said: [],
        previous: [
          past('Первый', day(1)),
          { ...past('Второй', day(2)), at: day(1) },
        ],
        revisedAt: day(2),
      }),
    );

    expect((await open(kit)).data.entry).toEqual({
      ...{ kind: 'review', text: 'Второй', until: day(2), erased: true },
    });
    expect((await open(kit, 1)).data.entry).toEqual({
      ...{ kind: 'review', text: 'Первый', until: day(1) },
    });
  });

  test('листание — от показанной страницы; номер за концом — последняя', async () => {
    const kit = pastKit(() =>
      roundOf({ previous: [past('Первый', day(1)), past('Второй', day(2))] }),
    );

    expect((await open(kit)).actions).toEqual(['next', 'toReviews']);
    const last = await open(kit, 9);
    expect(last.data).toMatchObject({ index: 1, total: 2 });
    expect(last.actions).toEqual(['prev', 'toReviews']);
  });

  test('прежнее о другом человеке из того же ответа сюда не попадает', async () => {
    const other = { ...past('О соученике', day(1)), personId: PEER_A };
    const kit = pastKit(() => roundOf({ previous: [other] }));

    expect((await open(kit)).data).toMatchObject({ status: 'none', total: 0 });
  });

  test('круг открыт — говорим, когда откроется, а не что прежнего нет', async () => {
    const { data } = await open(pastKit(openRoundOf));

    expect(data).toEqual({
      ...{ status: 'open', streamId: STREAM_1, closesAt: CLOSES_AT },
      ...{ index: 0, total: 0 },
    });
  });

  test('круга, ответа или круга про отзывы нет — кнопка прежняя', async () => {
    const missing = { status: 'missing' as const, index: 0, total: 0 };
    const gone = pastKit(roundOf);
    gone.ucs.answer(GetRoundUcDef, () =>
      refuse(RoundErrors.NOT_FOUND.make({ roundId: ROUND })),
    );
    const wish = pastKit(() => ({ ...roundOf(), app: 'polis' }));

    expect((await open(gone)).data).toEqual(missing);
    expect((await open(wish)).data).toEqual(missing);
    expect(
      (await open(pastKit(roundOf), 0, { askedId: askedId(7) })).data,
    ).toEqual(missing);
  });

  test('имена молчат — текст всё равно виден', async () => {
    const kit = pastKit(() =>
      roundOf({ previous: [past('Старался', day(2))] }),
    );
    kit.ucs.answer(GetUsersByIdsUcDef, silent);

    const { data } = await open(kit);

    expect(data.entry?.text).toBe('Старался');
    expect(data).not.toHaveProperty('author');
  });
});
