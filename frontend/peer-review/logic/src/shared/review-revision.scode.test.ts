import { describe, expect, test } from 'bun:test';
import { ReviseReviewUcDef } from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  GetRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReviewRevisionScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
  refuse,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-people.test-kit';
import {
  askedId,
  optionsOf,
  RoundsWorld,
  silent,
  TAKEN_BACK_AT,
} from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';

// Правка отправленного отзыва: что стоит сейчас, новый текст и молчание polis.

const trace = requestTrace('r-act');
const TEXT = 'Терпеливо разбирала мои ошибки';
const SENT: RoundSpec = { finished: true, said: { [MENTOR]: TEXT } };

const worldOf = (spec: RoundSpec = SENT) => {
  const world = new RoundsWorld();
  return { world, id: world.add(spec), kit: world.kit() };
};
const open = (kit: RuntimeKit, id: string, recipientId = MENTOR) =>
  kit.runtime.open(
    ReviewRevisionScreenDef.at({ campaignId: id, recipientId }),
    optionsOf(SUBJECT),
  );
type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as DataOf<typeof ReviewRevisionScreenDef>;
};
const actionsOf = (screen: Opened) =>
  screen
    .view()
    .actions.map(({ name }) => name)
    .sort();
const revisedIn = (kit: RuntimeKit) =>
  kit.ucs.calls
    .filter(({ uc }) => uc === 'reviseReview')
    .map(({ input }) => input);
const write = (screen: Opened, text: string) =>
  screen.act({ action: 'write', input: { text }, revision: 1, trace });

describe('правка отзыва — данные', () => {
  test('виден текст, что стоит; круг открыт — всем он ещё не виден', async () => {
    const { kit, id } = worldOf();

    const screen = await open(kit, id);

    expect(dataOf(screen)).toEqual({
      status: 'ready',
      review: {
        ...{ title: STREAM_TITLE, context: 'stream_fate', myRole: 'subject' },
        ...{ recipientRole: 'mentor', name: NAMES[MENTOR] },
        ...{ subjectOutcome: 'completed_passed', isOpened: false },
        currentText: TEXT,
      },
    });
    expect(actionsOf(screen)).toEqual(['guide', 'toRound', 'write']);
  });

  test('снятый — с днём и без текста', async () => {
    const { kit, id } = worldOf({
      ...{ finished: true, closed: 'all', takenBack: { [MENTOR]: TEXT } },
    });

    const { review } = dataOf(await open(kit, id));

    expect(review).toMatchObject({
      ...{ isOpened: true, takenBackAt: TAKEN_BACK_AT },
    });
    expect(review).not.toHaveProperty('currentText');
  });

  test('потоки молчат — править можно и без названия', async () => {
    const { kit, id } = worldOf();
    kit.ucs.answer(GetStreamUcDef, silent);

    const { status, review } = dataOf(await open(kit, id));

    expect(status).toBe('ready');
    expect(review).not.toHaveProperty('title');
  });

  test('круг не прочитан — отказ экрана, а не «не писал»', async () => {
    const { kit, id } = worldOf({ ...SENT, closed: 'all' });
    kit.ucs.answer(GetRoundUcDef, silent);

    expect((await open(kit, id)).view().status).toBe('refused');
  });

  test('«Готово» не нажато, старая кнопка, не тот человек — писать нельзя', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });

    const screens = [
      await open(kit, id),
      await open(kit, askedId(9)),
      await open(kit, id, SUBJECT),
    ];

    expect(screens.map((one) => dataOf(one))).toEqual([
      { status: 'notSent' },
      { status: 'missing' },
      { status: 'missing' },
    ]);
    for (const one of screens) expect(actionsOf(one)).toEqual(['toRound']);
  });
});

describe('правка отзыва — запись', () => {
  test('новый текст — об одном человеке, дальше окно с заметкой', async () => {
    const { world, kit, id } = worldOf({
      ...{ finished: true, said: { [MENTOR]: TEXT, [PEER_A]: TEXT } },
    });

    const outcome = await write(await open(kit, id), '  Помогала каждый день ');

    expect(outcome).toMatchObject({
      ...movedTo('reviewCampaign', { campaignId: id }),
      note: ReviewRevisionScreenDef.notes.revised.label,
    });
    expect(revisedIn(kit)).toEqual([
      {
        ...{ askedId: id, recipientId: MENTOR },
        text: 'Помогала каждый день',
      },
    ]);
    expect(world.saidIn(id)[PEER_A]).toBe(TEXT);
  });

  test('слишком короткий — отказ поля, в polis ничего не ушло', async () => {
    const { kit, id } = worldOf();

    expect(await write(await open(kit, id), 'да')).toMatchObject({
      kind: 'rejected',
    });
    expect(revisedIn(kit)).toEqual([]);
  });

  test('polis молчит — заметка: текст остался у человека', async () => {
    const { kit, id } = worldOf();
    const screen = await open(kit, id);
    kit.ucs.answer(ReviseReviewUcDef, silent);

    expect(await write(screen, 'Помогала каждый день')).toMatchObject({
      kind: 'stayed',
      note: ReviewRevisionScreenDef.notes.notRevised.label,
    });
  });

  test('прежних текстов слишком много — своя заметка: снять ещё можно', async () => {
    const { kit, id } = worldOf();
    const screen = await open(kit, id);
    kit.ucs.answer(ReviseReviewUcDef, () =>
      refuse(AnswerErrors.TOO_LONG.make()),
    );

    expect(await write(screen, 'Помогала каждый день')).toMatchObject({
      kind: 'stayed',
      note: ReviewRevisionScreenDef.notes.full.label,
    });
  });
});
