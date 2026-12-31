import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
  RoundErrors,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { CoreErrors, ok } from 'dmg-core';
import {
  expectErr,
  expectOk,
  TEST_TRACE,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import {
  closedRound,
  MENTOR,
  NIGHT,
  ROUND,
  STREAM,
  SUBJECT,
  silent,
} from '../round-mark.fixture';
import {
  ASKED,
  as,
  MATE,
  mineSent,
  SequelWorld,
  sentRound,
  touched,
} from '../round-sequel.fixture';
import { WriteReviewUc } from './write-review.uc';

// Первый отзыв — о менторе (у ментора о студенте) — заканчивает ответ в polis;
// дальше каждый уходит сразу, а о написанном после закрытия школа сообщает адресату.

const TEXT = 'Объяснял понятно и терпеливо';
let world: SequelWorld;

beforeEach(() => {
  world = new SequelWorld();
  world.polis
    .answer(GetMyAnswerUcDef, () => ok(mineSent()))
    .answer(ReviseAnswerUcDef, () => ok({ ...touched(), changed: true }));
});

const revise = (recipientId = MATE) =>
  new WriteReviewUc(world.deps(), PeerReviewModuleDef).handle(
    { askedId: ASKED, recipientId, text: TEXT },
    as(SUBJECT),
    TEST_TRACE,
  );
const revised = (recipientId: string, relation: string) => ({
  name: 'peer-review.round-mark.revised',
  payload: {
    ...{ roundId: ROUND, recipientId, relation },
    ...{ authorId: SUBJECT, streamId: STREAM },
  },
});

/** Ответ ещё не закончен: круг открыт, о менторе не писал. */
const notFinished = (round: Parameters<typeof mineSent>[0] = {}) => {
  const mine = mineSent({ closed: undefined, ...round });
  const { finishedAt: _, ...answer } = mine.answer;
  return ok({ ...mine, answer: { ...answer, state: 'new' as const } });
};
const course = () => ok({ ...mineSent().answer, state: 'started' as const });
const inputOf = (name: string) =>
  world.polis.received.find(({ def }) => def.name === name)?.input;

describe('WriteReviewUc: первый отзыв', () => {
  beforeEach(() => {
    world.polis
      .answer(GetMyAnswerUcDef, () => notFinished())
      .answer(SaveAnswerUcDef, course)
      .answer(FinishAnswerUcDef, () =>
        ok({ roundClosed: false, answered: true }),
      );
  });

  it('о менторе — записан и закончен одним действием', async () => {
    expect(expectOk(await revise(MENTOR))).toEqual({ changed: true });

    expect(world.asked()).toEqual([
      'getMyAnswer',
      'saveAnswer',
      'finishAnswer',
    ]);
    expect(inputOf('saveAnswer')).toEqual({
      ...{ askedId: ASKED, part: 'mentor', personId: MENTOR },
      ...{ question: 'text', said: { words: TEXT } },
    });
    expect(inputOf('finishAnswer')).toEqual({ askedId: ASKED });
    expect(world.events()).toEqual([]);
  });

  it('записан, а закончить не вышло — отказ, а не «записан»; повтор доводит', async () => {
    world.polis.answer(FinishAnswerUcDef, silent);
    expectErr(await revise(MENTOR), CoreErrors.SERVICE_UNAVAILABLE.code);

    world.polis.answer(FinishAnswerUcDef, () =>
      ok({ roundClosed: true, answered: true }),
    );

    expect(expectOk(await revise(MENTOR))).toEqual({ changed: true });
  });

  it('о соученике раньше ментора — отказ: иначе прочёл бы отзыв ментора до своего', async () => {
    world.polis.answer(ReviseAnswerUcDef, () =>
      AnswerErrors.NOT_FINISHED.err(),
    );

    expectErr(await revise(MATE), AnswerErrors.NOT_FINISHED.code);

    expect(world.asked()).toEqual(['getMyAnswer', 'reviseAnswer']);
  });

  it.each([
    ['закончен', () => AnswerErrors.FINISHED.err()],
    [
      'закончен, и круг закрылся',
      () => RoundErrors.CLOSED.err({ by: 'all', closedAt: 3 }),
    ],
  ])(
    'ответ %s, пока читали: пишет как правку, тот же текст — не отказ',
    async (_, refuse) => {
      world.polis
        .answer(SaveAnswerUcDef, refuse)
        .answer(ReviseAnswerUcDef, () => ok({ ...touched(), changed: false }));

      expect(expectOk(await revise(MENTOR))).toEqual({ changed: false });
    },
  );

  it('срок вышел — отказ', async () => {
    world.polis
      .answer(SaveAnswerUcDef, () =>
        RoundErrors.CLOSED.err({ by: 'expired', closedAt: 3 }),
      )
      .answer(ReviseAnswerUcDef, () => AnswerErrors.NOT_FINISHED.err());

    expectErr(await revise(MENTOR), AnswerErrors.NOT_FINISHED.code);
  });

  it('слишком длинно — отказ polis, ответ не закончен', async () => {
    world.polis.answer(SaveAnswerUcDef, () => AnswerErrors.TOO_LONG.err());

    expectErr(await revise(MENTOR), AnswerErrors.TOO_LONG.code);

    expect(world.asked()).not.toContain('finishAnswer');
  });
});

describe('WriteReviewUc: ответ закончен', () => {
  it.each([
    [MATE, 'classmates', 'classmate'],
    [MENTOR, 'mentor', 'student'],
  ])(
    'текст записан от имени автора; сообщают одному, хотя ответ о двоих',
    async (recipientId, part, relation) => {
      world.told();

      expect(expectOk(await revise(recipientId))).toEqual({ changed: true });

      expect(world.events()).toEqual([revised(recipientId, relation)]);
      const write = world.polis.received.find(
        ({ def }) => def.name === 'reviseAnswer',
      );
      expect(write?.input).toEqual({
        ...{ askedId: ASKED, part, personId: recipientId },
        ...{ question: 'text', said: { words: TEXT } },
      });
      expect(write?.caller.person()?.subject()?.uuid).toBe(SUBJECT);
    },
  );

  it('polis замолчал до записи — отказ: после неё сообщение пропало бы, повтор ответит «так и было»', async () => {
    world.told().polis.answer(GetRoundUcDef, silent);

    expectErr(await revise(), CoreErrors.SERVICE_UNAVAILABLE.code);

    expect(world.asked()).toEqual(['getMyAnswer', 'getRound']);
  });

  it('до сих пор о нём не писал — сообщают о новом отзыве, а не об изменённом', async () => {
    world.told().polis.answer(GetRoundUcDef, () => ok(closedRound()));

    expectOk(await revise());

    const { name, payload } = revised(MATE, 'classmate');
    expect(world.events()).toEqual([
      { name, payload: { ...payload, isFirst: true } },
    ]);
  });

  it('прежний отзыв сняли мимо школы — для неё он новый', async () => {
    world.told().polis.answer(GetRoundUcDef, () =>
      ok(
        sentRound({
          answers: sentRound().answers?.map(({ said, ...one }) => ({
            ...one,
            said: [],
            previous: said.map((words) => ({ ...words, until: 3 })),
          })),
        }),
      ),
    );

    expectOk(await revise());

    expect(world.events()).toMatchObject([{ payload: { isFirst: true } }]);
  });

  it('отметка не записалась — отзыв всё равно стоит: отказа нет, в журнале строка', async () => {
    world.told().broken();

    expect(expectOk(await revise())).toEqual({ changed: true });

    expect(world.events()).toEqual([]);
    expect(world.lost()).toHaveLength(1);
  });

  it('отметку изменил кто-то ещё — тоже не отказ, а строка в журнале', async () => {
    world.told().conflicted();

    expect(expectOk(await revise())).toEqual({ changed: true });

    expect(world.events()).toEqual([]);
    expect(world.lost()).toHaveLength(1);
  });

  it('с ночи ждёт своё слово, утренний проход ещё не шёл — говорит о том и другом', async () => {
    const word = { recipientId: SUBJECT, personId: MATE, streamId: STREAM };
    world.roundMarks.seed({
      ...{ uuid: ROUND, createdAt: 2, updatedAt: 2, version: 0, toldAt: 2 },
      waiting: [{ kind: 'own_word', ...word }],
    });

    expectOk(await revise());

    expect(world.events()).toEqual([
      {
        name: 'peer-review.round-mark.ownWord',
        payload: { roundId: ROUND, ...word },
      },
      revised(MATE, 'classmate'),
    ]);
    expect(world.lost()).toEqual([]);
  });

  it('о двоих правят разом — сообщают обоим', async () => {
    world.told();

    const both = await Promise.all([revise(MATE), revise(MENTOR)]);

    for (const each of both) expectOk(each);
    expect(world.events()).toHaveLength(2);
  });

  it('тот же текст — сообщать не о чем', async () => {
    world
      .told()
      .polis.answer(ReviseAnswerUcDef, () =>
        ok({ ...touched(), changed: false }),
      );

    expect(expectOk(await revise())).toEqual({ changed: false });

    expect(world.events()).toEqual([]);
  });

  it('круг ещё идёт — адресат отзыва не видел, сообщать рано', async () => {
    world.polis.answer(GetMyAnswerUcDef, () =>
      ok(mineSent({ closed: undefined })),
    );

    expect(expectOk(await revise())).toEqual({ changed: true });

    expect(world.events()).toEqual([]);
    expect(await world.mark()).toBeUndefined();
  });

  it('о круге ещё не сказано — молчит: «Новый отзыв» придёт с новым текстом', async () => {
    expect(expectOk(await revise())).toEqual({ changed: true });

    expect(world.events()).toEqual([]);
    expect(await world.mark()).toBeUndefined();
  });

  describe('перенесённый круг: о правке сказано, о прежнем — ничего и потом', () => {
    it.each([
      ['назван перенесённым', () => world.imported()],
      [
        'открыт до мига переноса',
        () => {
          world.roundsMovedAt = async () => Number.MAX_SAFE_INTEGER;
        },
      ],
    ])('%s', async (_, move) => {
      move();

      expectOk(await revise());

      expect(world.events()).toEqual([revised(MATE, 'classmate')]);
      expect(await world.roundMarks.findUntold()).toEqual([]);
    });

    it('ночью правка ждёт утра, прежнее — не ждёт', async () => {
      world.imported().ctx = testAppContext({ at: NIGHT });

      expectOk(await revise());

      expect(world.events()).toEqual([]);
      expect((await world.mark())?.waiting).toHaveLength(1);
      expect(await world.roundMarks.findUntold()).toEqual([]);
    });
  });

  it('миг переноса не узнать — сбой до записи, а не после неё', async () => {
    world.roundsMovedAt = () => Promise.reject(new Error('отметки нет'));

    expectErr(await revise(), CoreErrors.SERVER_INTERNAL.code);

    expect(world.asked()).not.toContain('reviseAnswer');
  });

  it('ночью — ждёт утра', async () => {
    world.told().ctx = testAppContext({ at: NIGHT });

    expect(expectOk(await revise())).toEqual({ changed: true });

    expect(world.events()).toEqual([]);
    expect((await world.mark())?.waiting).toMatchObject([
      { kind: 'revised', recipientId: MATE },
    ]);
  });

  it('о нём в ответе не спрашивали — отказ, в polis не писали', async () => {
    expectErr(await revise(testUuid('чужой')), AnswerErrors.OFF_PATH.code);

    expect(world.asked()).toEqual(['getMyAnswer']);
  });

  it('анкета желания — не отзыв', async () => {
    world.polis.answer(GetMyAnswerUcDef, () =>
      ok(
        mineSent({
          occasion: { kind: 'course-wish', key: SUBJECT, label: 'Желание' },
        }),
      ),
    );

    expectErr(await revise(), AnswerErrors.NOT_ASKED.code);

    expect(world.asked()).toEqual(['getMyAnswer']);
  });

  it('весь ответ стёрт мимо школы — отказ polis как есть, сообщения нет', async () => {
    world
      .told()
      .polis.answer(ReviseAnswerUcDef, () =>
        AnswerErrors.ERASED.err({ erasedAt: 3 }),
      );

    expectErr(await revise(), AnswerErrors.ERASED.code);

    expect(world.events()).toEqual([]);
  });
});
