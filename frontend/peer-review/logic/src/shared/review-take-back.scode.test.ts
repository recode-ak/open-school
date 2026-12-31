import { describe, expect, test } from 'bun:test';
import { ReviseReviewUcDef } from '@o-scl/domain/peer-review/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReviewTakeBackScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { MENTOR, NAMES, PEER_A, SUBJECT } from '../peer-review-people.test-kit';
import {
  askedId,
  optionsOf,
  RoundsWorld,
  silent,
} from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';

// Вопрос о снятии: о ком он и что снимается отзыв только об этом человеке.

const trace = requestTrace('r-act');
const TEXT = 'Терпеливо разбирала мои ошибки';
const SENT: RoundSpec = { finished: true, said: { [MENTOR]: TEXT } };

const worldOf = (spec: RoundSpec = SENT) => {
  const world = new RoundsWorld();
  return { world, id: world.add(spec), kit: world.kit() };
};
const open = (kit: RuntimeKit, id: string, recipientId = MENTOR) =>
  kit.runtime.open(
    ReviewTakeBackScreenDef.at({ campaignId: id, recipientId }),
    optionsOf(SUBJECT),
  );
type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as DataOf<typeof ReviewTakeBackScreenDef>;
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
const takeBack = (screen: Opened) =>
  screen.act({ action: 'takeBack', input: {}, revision: 1, trace });

describe('снять отзыв', () => {
  test('назван один человек', async () => {
    const { kit, id } = worldOf();

    const screen = await open(kit, id);

    expect(dataOf(screen)).toEqual({
      ...{ status: 'ready', isStanding: true },
      ...{ name: NAMES[MENTOR], recipientRole: 'mentor' },
    });
    expect(actionsOf(screen)).toEqual(['takeBack', 'toRound']);
  });

  test('снимается отзыв о нём, остальные целы; дальше окно с заметкой', async () => {
    const { world, kit, id } = worldOf({
      ...{ finished: true, said: { [MENTOR]: TEXT, [PEER_A]: TEXT } },
    });

    expect(await takeBack(await open(kit, id))).toMatchObject({
      ...movedTo('reviewCampaign', { campaignId: id }),
      note: ReviewTakeBackScreenDef.notes.takenBack.label,
    });
    expect(revisedIn(kit)).toEqual([
      { askedId: id, recipientId: MENTOR, text: null },
    ]);
    expect(world.saidIn(id)).toEqual({ [PEER_A]: TEXT });
  });

  test('снимать нечего, не отправлено, старая кнопка — «Снять» нет', async () => {
    const sent = worldOf();
    const draft = worldOf({ said: { [MENTOR]: TEXT } });

    const screens = [
      await open(sent.kit, sent.id, PEER_A),
      await open(draft.kit, draft.id),
      await open(sent.kit, askedId(9)),
    ];

    expect(
      screens.map((one) => {
        const { status, isStanding } = dataOf(one);
        return [status, isStanding];
      }),
    ).toEqual([
      ['ready', false],
      ['notSent', false],
      ['missing', false],
    ]);
    for (const one of screens) expect(actionsOf(one)).toEqual(['toRound']);
  });

  test('polis молчит — заметка: снят ли, неизвестно', async () => {
    const { kit, id } = worldOf();
    const screen = await open(kit, id);
    kit.ucs.answer(ReviseReviewUcDef, silent);

    expect(await takeBack(screen)).toMatchObject({
      kind: 'stayed',
      note: ReviewTakeBackScreenDef.notes.notTakenBack.label,
    });
  });
});
