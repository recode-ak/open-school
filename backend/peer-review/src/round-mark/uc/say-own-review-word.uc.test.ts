import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  EraseOwnWordUcDef,
  GetRoundUcDef,
  RoundErrors,
  SayOwnWordUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { CoreErrors, ok } from 'dmg-core';
import {
  expectErr,
  expectOk,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import {
  closedRound,
  MENTOR,
  NIGHT,
  ROUND,
  STREAM,
  SUBJECT,
} from '../round-mark.fixture';
import {
  as,
  MATE,
  SequelWorld,
  sentRound,
  touched,
} from '../round-sequel.fixture';
import { SayOwnReviewWordUc } from './say-own-review-word.uc';

// «Дописать своё»: слово ставит polis, школа сообщает тем, кто о человеке сказал.

const TEXT = 'Я болел две недели';
let world: SequelWorld;

beforeEach(() => {
  world = new SequelWorld();
  answers(true);
});

const answers = (changed: boolean) =>
  world.polis.answer(SayOwnWordUcDef, () =>
    ok({
      ...touched({ about: [SUBJECT], authorIds: [MENTOR, MATE] }),
      changed,
    }),
  );
const say = (text: string | null = TEXT) =>
  new SayOwnReviewWordUc(world.deps(), PeerReviewModuleDef).handle(
    { roundId: ROUND, text },
    as(SUBJECT),
    TEST_TRACE,
  );
const toAuthor = (recipientId: string) => ({
  name: 'peer-review.round-mark.ownWord',
  payload: {
    ...{ roundId: ROUND, recipientId },
    ...{ personId: SUBJECT, streamId: STREAM },
  },
});

describe('SayOwnReviewWordUc', () => {
  it('слово записано от имени человека; сообщают каждому автору', async () => {
    world.told();

    expect(expectOk(await say())).toEqual({ changed: true });

    expect(world.events()).toEqual([toAuthor(MENTOR), toAuthor(MATE)]);
    const write = world.polis.received.at(-1);
    expect(write).toMatchObject({
      def: { name: 'sayOwnWord' },
      input: { roundId: ROUND, text: TEXT },
    });
    expect(write?.caller.person()?.subject()?.uuid).toBe(SUBJECT);
  });

  it('то же слово — сообщать не о чем', async () => {
    world.told();
    answers(false);

    expect(expectOk(await say())).toEqual({ changed: false });

    expect(world.events()).toEqual([]);
  });

  it('о круге ещё не сказано — авторам сообщают, а «Новый отзыв» школа всё ещё должна', async () => {
    expectOk(await say());

    expect(world.events()).toEqual([toAuthor(MENTOR), toAuthor(MATE)]);
    expect(await world.roundMarks.findUntold()).toHaveLength(1);
  });

  it('ночью — ждёт утра', async () => {
    world.told().ctx = testAppContext({ at: NIGHT });

    expectOk(await say());

    expect(world.events()).toEqual([]);
    expect((await world.mark())?.waiting).toHaveLength(2);
  });

  it('перенесённый круг: о слове сказано, «Новый отзыв» школа не должна', async () => {
    world.imported();

    expectOk(await say());

    expect(world.events()).toEqual([toAuthor(MENTOR), toAuthor(MATE)]);
    expect(await world.roundMarks.findUntold()).toEqual([]);
  });

  it('миг переноса не узнать — сбой до записи, а не после неё', async () => {
    world.roundsMovedAt = () => Promise.reject(new Error('отметки нет'));

    expectErr(await say(), CoreErrors.SERVER_INTERNAL.code);

    expect(world.asked()).not.toContain('sayOwnWord');
  });

  it('анкета желания — не отзыв, слова не пишем', async () => {
    world.polis.answer(GetRoundUcDef, () =>
      ok(
        closedRound({
          occasion: { kind: 'course-wish', key: SUBJECT, label: 'Желание' },
        }),
      ),
    );

    expectErr(await say(), RoundErrors.NOT_FOUND.code);

    expect(world.asked()).toEqual(['getRound']);
  });

  it('отметка не записалась — слово всё равно стоит: отказа нет', async () => {
    world.told().broken();

    expect(expectOk(await say())).toEqual({ changed: true });

    expect(world.events()).toEqual([]);
  });

  it('с ночи ждёт правка отзыва, утренний проход ещё не шёл — говорит о том и другом', async () => {
    const review = {
      ...{ recipientId: SUBJECT, authorId: MENTOR, streamId: STREAM },
      relation: 'mentor' as const,
    };
    world.roundMarks.seed({
      ...{ uuid: ROUND, createdAt: 2, updatedAt: 2, version: 0, toldAt: 2 },
      waiting: [{ kind: 'revised', ...review }],
    });

    expectOk(await say());

    expect(world.events()).toEqual([
      {
        name: 'peer-review.round-mark.revised',
        payload: { roundId: ROUND, ...review },
      },
      toAuthor(MENTOR),
      toAuthor(MATE),
    ]);
  });

  describe('«Снять»', () => {
    const withWord = () =>
      world.polis
        .answer(EraseOwnWordUcDef, () => ok(touched()))
        .answer(GetRoundUcDef, () =>
          ok(
            sentRound({
              ownWords: [{ personId: SUBJECT, text: TEXT, at: 3 }],
            }),
          ),
        );

    it('снято: авторам не пишем, миг переноса не нужен', async () => {
      world.told();
      withWord();
      world.roundsMovedAt = () => Promise.reject(new Error('отметки нет'));

      expect(expectOk(await say(null))).toEqual({ changed: true });

      expect(world.asked()).toEqual(['getRound', 'eraseOwnWord']);
      expect(world.events()).toEqual([]);
    });

    it('ночью сказал и снял — утра не ждёт ничего', async () => {
      world.told().ctx = testAppContext({ at: NIGHT });
      expectOk(await say());
      withWord();

      expectOk(await say(null));

      expect(await world.mark()).not.toHaveProperty('waiting');
    });

    it('уже снято — polis молча согласен, менять было нечего', async () => {
      withWord();
      world.polis.answer(GetRoundUcDef, () =>
        ok(
          sentRound({
            ownWords: [{ personId: SUBJECT, at: 3, erasedAt: 4 }],
          }),
        ),
      );

      expect(expectOk(await say(null))).toEqual({ changed: false });
    });

    it('снимать нечего — отказ polis как есть', async () => {
      world.polis.answer(EraseOwnWordUcDef, () =>
        RoundErrors.NO_OWN_WORD.err(),
      );

      expectErr(await say(null), RoundErrors.NO_OWN_WORD.code);
    });
  });

  it('о нём никто не сказал — отказ polis как есть', async () => {
    world.polis.answer(SayOwnWordUcDef, () =>
      RoundErrors.NOTHING_ABOUT_YOU.err(),
    );

    expectErr(await say(), RoundErrors.NOTHING_ABOUT_YOU.code);

    expect(await world.mark()).toBeUndefined();
  });
});
