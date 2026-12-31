import { describe, expect, test } from 'bun:test';
import {
  REVIEW_TEXT_MAX_LENGTH,
  REVIEW_TEXT_MIN_LENGTH,
} from '@o-scl/domain/peer-review/contract';
import { SaveAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ReviewWordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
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

// Ввод отзыва: черновик в polis, пределы текста и окно, закрытое под рукой.

const trace = requestTrace('r-act');
const TEXT = 'Терпеливо разбирала мои ошибки';

const open = (kit: RuntimeKit, id: string, recipientId = PEER_A) =>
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
const savedIn = (kit: RuntimeKit) =>
  kit.ucs.calls
    .filter(({ uc }) => uc === 'saveAnswer')
    .map(({ input }) => input);

const worldOf = (spec: RoundSpec = {}) => {
  const world = new RoundsWorld();
  return { world, id: world.add(spec), kit: world.kit() };
};

describe('ввод отзыва — данные', () => {
  test('кому, по какому потоку и до какого часа', async () => {
    const { kit, id } = worldOf();

    const screen = await open(kit, id);

    expect(dataOf(screen)).toEqual({
      ...{ status: 'open', closesAt: CLOSES_AT },
      review: {
        ...{ title: STREAM_TITLE, context: 'stream_fate', myRole: 'subject' },
        ...{ recipientRole: 'student', part: 'classmates' },
        ...{ name: NAMES[PEER_A], subjectOutcome: 'completed_passed' },
      },
    });
    expect(actionsOf(screen)).toEqual(['guide', 'hub', 'write']);
  });

  test('уже написан — показан прежний текст', async () => {
    const { kit, id } = worldOf({ said: { [PEER_A]: TEXT } });

    expect(dataOf(await open(kit, id)).review?.currentText).toBe(TEXT);
  });

  test('потоки молчат — писать можно и без названия', async () => {
    const { kit, id } = worldOf();
    kit.ucs.answer(GetStreamUcDef, silent);

    const { status, review } = dataOf(await open(kit, id));

    expect(status).toBe('open');
    expect(review).not.toHaveProperty('title');
  });

  test.each([
    ['sent', { finished: true }, ['hub', 'toRound']],
    ['opened', { finished: true, closed: 'all' }, ['hub', 'toRound']],
    ['closed', { closed: 'expired' }, ['hub']],
    ['returned', { closed: 'app' }, ['hub']],
  ] as const)('%s — писать здесь нельзя', async (status, spec, actions) => {
    const { kit, id } = worldOf(spec);

    const screen = await open(kit, id);

    expect(dataOf(screen)).toEqual({ status, closesAt: CLOSES_AT });
    expect(actionsOf(screen)).toEqual([...actions]);
  });

  test('прежняя кнопка — `missing`; о человеке не спрашивают — `noRecipient`', async () => {
    const { kit, id } = worldOf();

    expect(dataOf(await open(kit, askedId(9)))).toEqual({ status: 'missing' });
    expect(dataOf(await open(kit, id, SUBJECT)).status).toBe('noRecipient');
  });
});

describe('ввод отзыва — запись', () => {
  test('текст ложится в часть своего адресата и возвращает в окно', async () => {
    const { kit, id } = worldOf();

    const outcome = await write(await open(kit, id), `  ${TEXT}\n`);

    expect(outcome).toEqual({ kind: 'exited', exit: 'written' });
    expect(savedIn(kit)).toEqual([
      {
        ...{ askedId: id, part: 'classmates', personId: PEER_A },
        ...{ question: 'text', said: { words: TEXT } },
      },
    ]);
  });

  test('ментору — в часть ментора', async () => {
    const { kit, id } = worldOf();

    await write(await open(kit, id, MENTOR));

    expect(savedIn(kit)).toMatchObject([{ part: 'mentor', personId: MENTOR }]);
  });

  test.each([
    ['короче предела', REVIEW_TEXT_MIN_LENGTH - 1],
    ['длиннее предела', REVIEW_TEXT_MAX_LENGTH + 1],
  ])('%s — отказ поля, в polis ничего не ушло', async (_, length) => {
    const { kit, id } = worldOf();

    const outcome = await write(await open(kit, id), 'а'.repeat(length));

    expect(outcome).toMatchObject({ kind: 'rejected' });
    expect(savedIn(kit)).toEqual([]);
  });

  test.each([
    [
      'окно закрылось',
      'closed',
      (w: RoundsWorld, id: string) => w.close(id, 'expired'),
    ],
    [
      'студент вернулся',
      'returned',
      (w: RoundsWorld, id: string) => w.close(id, 'app'),
    ],
    [
      'отправлено с другого устройства',
      'sent',
      (w: RoundsWorld, id: string) => w.finish(id),
    ],
  ] as const)(
    '%s, пока писал, — экран говорит об этом',
    async (_, status, happen) => {
      const { world, kit, id } = worldOf();
      const screen = await open(kit, id);
      happen(world, id);

      expect(await write(screen)).toEqual({ kind: 'stayed', revision: 2 });
      expect(world.saidIn(id)).toEqual({});
      expect(dataOf(screen).status).toBe(status);
    },
  );

  test('polis молчит — заметка: текст остался у человека', async () => {
    const { kit, id } = worldOf();
    const screen = await open(kit, id);
    kit.ucs.answer(SaveAnswerUcDef, silent);

    expect(await write(screen)).toMatchObject({
      kind: 'stayed',
      note: ReviewWordsScreenDef.notes.notWritten.label,
    });
  });
});
