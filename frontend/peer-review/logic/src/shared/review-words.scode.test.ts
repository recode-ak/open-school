import { describe, expect, test } from 'bun:test';
import {
  REVIEW_TEXT_MAX_LENGTH,
  REVIEW_TEXT_MIN_LENGTH,
  WriteReviewUcDef,
} from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  FinishAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReviewWordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
  PEER_B,
  refuse,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-people.test-kit';
import {
  askedId,
  CLOSES_AT,
  optionsOf,
  RoundsWorld,
  silent,
} from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';

// Ввод отзыва: сначала о менторе, дальше экран сам ведёт по соученикам.

const trace = requestTrace('r-act');
const TEXT = 'Терпеливо разбирала мои ошибки';
const { written: WRITTEN, notNow: NOT_NOW } = ReviewWordsScreenDef.notes;

const open = (kit: RuntimeKit, id: string, recipientId = MENTOR) =>
  kit.runtime.open(
    ReviewWordsScreenDef.at({ campaignId: id, recipientId }),
    optionsOf(SUBJECT),
  );
type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as DataOf<typeof ReviewWordsScreenDef>;
};
const actionsOf = (screen: Opened) =>
  screen
    .view()
    .actions.map(({ name }) => name)
    .sort();
const write = (screen: Opened, text = TEXT) =>
  screen.act({ action: 'write', input: { text }, revision: 1, trace });
const press = (screen: Opened, action: string) =>
  screen.act({ action, revision: 1, trace });
const sentIn = (kit: RuntimeKit, name: string) =>
  kit.ucs.calls.filter(({ uc }) => uc === name).map(({ input }) => input);

const worldOf = (spec: RoundSpec = {}) => {
  const world = new RoundsWorld();
  return { world, id: world.add(spec), kit: world.kit() };
};
/** Адреса, куда экран ведёт дальше. */
const words = (campaignId: string, recipientId: string) =>
  movedTo('reviewInput', { campaignId, recipientId });
const round = (campaignId: string) => movedTo('reviewCampaign', { campaignId });

describe('ввод отзыва — что на экране', () => {
  test('о менторе: кому, по какому потоку, до какого часа и кто следующий', async () => {
    const { kit, id } = worldOf();

    const screen = await open(kit, id);

    expect(dataOf(screen)).toEqual({
      ...{ status: 'open', closesAt: CLOSES_AT, nextId: PEER_A },
      review: {
        ...{ title: STREAM_TITLE, context: 'stream_fate', myRole: 'subject' },
        ...{ recipientRole: 'mentor', name: NAMES[MENTOR] },
        subjectOutcome: 'completed_passed',
      },
    });
    expect(actionsOf(screen)).toEqual(['finish', 'guide', 'hub', 'write']);
  });

  test('о соученике, когда ответ закончен: пишут или идут к следующему', async () => {
    const { kit, id } = worldOf({ finished: true });

    const screen = await open(kit, id, PEER_A);

    expect(dataOf(screen)).toMatchObject({
      ...{ status: 'finished', nextId: PEER_B },
      review: { recipientRole: 'student', name: NAMES[PEER_A] },
    });
    expect(actionsOf(screen)).toEqual(['guide', 'hub', 'skip', 'write']);
  });

  test('отзыв стоит — показан и редактируется, пропускать нечего', async () => {
    const { kit, id } = worldOf({ finished: true, said: { [PEER_A]: TEXT } });

    const screen = await open(kit, id, PEER_A);

    expect(dataOf(screen).review?.currentText).toBe(TEXT);
    expect(actionsOf(screen)).toEqual(['guide', 'hub', 'toRound', 'write']);
  });

  test('записан, а ответ не закончен — «Отправить» на месте «Пропустить»', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });

    const screen = await open(kit, id);

    expect(dataOf(screen).review?.currentText).toBe(TEXT);
    expect(actionsOf(screen)).toEqual(['guide', 'hub', 'send', 'write']);
  });

  test('о соученике раньше ментора не пишут', async () => {
    const { kit, id } = worldOf();

    const screen = await open(kit, id, PEER_A);

    expect(dataOf(screen)).toEqual({
      ...{ status: 'mentorFirst', closesAt: CLOSES_AT },
    });
    expect(actionsOf(screen)).toEqual(['hub', 'toRound']);
  });

  test('потоки молчат — писать можно и без названия', async () => {
    const { kit, id } = worldOf();
    kit.ucs.answer(GetStreamUcDef, silent);

    const { status, review } = dataOf(await open(kit, id));

    expect(status).toBe('open');
    expect(review).not.toHaveProperty('title');
  });

  test.each([
    ['closed', 'expired'],
    ['returned', 'app'],
  ] as const)('%s — писать поздно', async (status, closed) => {
    const { kit, id } = worldOf({ closed });

    const screen = await open(kit, id);

    expect(dataOf(screen)).toEqual({ status, closesAt: CLOSES_AT });
    expect(actionsOf(screen)).toEqual(['hub']);
  });

  test('прежняя кнопка — `missing`; о человеке не спрашивают — `noRecipient`', async () => {
    const { kit, id } = worldOf();

    expect(dataOf(await open(kit, askedId(9)))).toEqual({ status: 'missing' });
    expect(dataOf(await open(kit, id, SUBJECT)).status).toBe('noRecipient');
  });
});

describe('ввод отзыва — запись', () => {
  test('весь путь: ментор, соученик, соученик — и окно', async () => {
    const { world, kit, id } = worldOf();
    const note = WRITTEN.label;

    expect(await write(await open(kit, id), `  ${TEXT}\n`)).toEqual({
      ...{ ...words(id, PEER_A), note },
    });
    expect(await write(await open(kit, id, PEER_A))).toEqual({
      ...{ ...words(id, PEER_B), note },
    });
    expect(await write(await open(kit, id, PEER_B))).toEqual({
      ...{ ...round(id), note },
    });
    expect(world.saidIn(id)).toEqual({
      ...{ [MENTOR]: TEXT, [PEER_A]: TEXT, [PEER_B]: TEXT },
    });
    expect(sentIn(kit, WriteReviewUcDef.name)[0]).toEqual({
      ...{ askedId: id, recipientId: MENTOR, text: TEXT },
    });
  });

  test('«Пропустить» о менторе заканчивает ответ, о соученике — только ведёт дальше', async () => {
    const { world, kit, id } = worldOf();

    expect(await press(await open(kit, id), 'finish')).toEqual(
      words(id, PEER_A),
    );
    expect(await press(await open(kit, id, PEER_A), 'skip')).toEqual(
      words(id, PEER_B),
    );
    expect(await press(await open(kit, id, PEER_B), 'skip')).toEqual(round(id));
    expect(sentIn(kit, FinishAnswerUcDef.name)).toEqual([{ askedId: id }]);
    expect(world.saidIn(id)).toEqual({});
  });

  test('ментор пишет об одном — после отзыва сразу окно', async () => {
    const { kit, id } = worldOf({ role: 'mentor' });

    expect(await write(await open(kit, id, SUBJECT))).toMatchObject(round(id));
  });

  test('кому уже написано, того не предлагаем; правка ведёт в окно', async () => {
    const { kit, id } = worldOf({ finished: true, said: { [PEER_A]: TEXT } });

    expect(await write(await open(kit, id))).toMatchObject(words(id, PEER_B));
    expect(
      await write(await open(kit, id, PEER_A), 'Дополнил мысль'),
    ).toMatchObject({ ...round(id), note: WRITTEN.label });
  });

  test('окно закрылось, отзыв о менторе пропущен — о соученике пишут всё равно', async () => {
    const { world, kit, id } = worldOf({ finished: true, closed: 'all' });

    await write(await open(kit, id, PEER_A));

    expect(world.saidIn(id)).toEqual({ [PEER_A]: TEXT });
  });

  test('«Отправить» заканчивает ответ с записанным текстом', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });

    expect(await press(await open(kit, id), 'send')).toEqual({
      ...{ ...words(id, PEER_A), note: WRITTEN.label },
    });
    expect(sentIn(kit, FinishAnswerUcDef.name)).toEqual([{ askedId: id }]);
  });

  test.each([
    ['короче предела', REVIEW_TEXT_MIN_LENGTH - 1],
    ['длиннее предела', REVIEW_TEXT_MAX_LENGTH + 1],
  ])('%s — отказ поля, ничего не ушло', async (_, length) => {
    const { kit, id } = worldOf();

    const outcome = await write(await open(kit, id), 'а'.repeat(length));

    expect(outcome).toMatchObject({ kind: 'rejected' });
    expect(sentIn(kit, WriteReviewUcDef.name)).toEqual([]);
  });

  test.each([
    ['срок вышел', 'expired', 'closed'],
    ['студент вернулся', 'app', 'returned'],
  ] as const)(
    '%s, пока писал, — экран говорит об этом, а не «записан»',
    async (_, by, status) => {
      const { world, kit, id } = worldOf();
      const screen = await open(kit, id);
      world.close(id, by);

      expect(await write(screen)).toEqual({ kind: 'stayed', revision: 2 });
      expect(world.saidIn(id)).toEqual({});
      expect(dataOf(screen).status).toBe(status);
    },
  );
});

describe('ввод отзыва — polis отказал', () => {
  test('молчит — отказ на форме: текст цел, «записан» не сказано', async () => {
    const { kit, id } = worldOf();
    const screen = await open(kit, id);
    kit.ucs.answer(WriteReviewUcDef, silent);

    const outcome = await write(screen);

    expect(outcome.kind).toBe('refused');
    expect(JSON.stringify(outcome)).not.toContain(WRITTEN.label);
  });

  test('не хватило места — тоже отказ на форме', async () => {
    const { kit, id } = worldOf();
    const screen = await open(kit, id);
    kit.ucs.answer(WriteReviewUcDef, () =>
      refuse(AnswerErrors.TOO_LONG.make()),
    );

    expect(await write(screen)).toMatchObject({ kind: 'refused' });
  });

  test.each([
    ['finish', {}],
    ['send', { said: { [MENTOR]: TEXT } }],
  ] as const)(
    'молчит на «%s» — тот же экран и слова об этом',
    async (action, spec) => {
      const { kit, id } = worldOf(spec);
      const screen = await open(kit, id);
      kit.ucs.answer(FinishAnswerUcDef, silent);

      expect(await press(screen, action)).toMatchObject({
        ...{ kind: 'stayed', note: NOT_NOW.label },
      });
    },
  );
});
