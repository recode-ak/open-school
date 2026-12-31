import { describe, expect, test } from 'bun:test';
import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReviewRoundsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  STREAM_2,
  STREAM_TITLE,
  SUBJECT,
  SUBJECT_2,
} from '../peer-review-people.test-kit';
import {
  askedId,
  CLOSES_AT,
  optionsOf,
  RoundsWorld,
  silent,
} from '../peer-review-rounds.test-kit';

// «Мои отзывы»: открытые круги человека, где спрашивают об отзывах.

const trace = requestTrace('r-act');

const open = (kit: RuntimeKit, page = 0, me = SUBJECT) =>
  kit.runtime.open(ReviewRoundsScreenDef.at({ page }), optionsOf(me));
type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as DataOf<typeof ReviewRoundsScreenDef>;
};
const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map(({ input }) => input);

describe('мои отзывы', () => {
  test('карточка студента: поток, срок, ответ не закончен', async () => {
    const world = new RoundsWorld();
    const id = world.add();

    const { cards } = dataOf(await open(world.kit()));

    expect(cards).toEqual([
      {
        ...{ campaignId: id, no: 1, label: `1. ${STREAM_TITLE}` },
        ...{ title: STREAM_TITLE, context: 'stream_fate', myRole: 'subject' },
        subjectOutcome: 'completed_passed',
        ...{ closesAt: CLOSES_AT, finished: false },
      },
    ]);
  });

  test('ментору — о ком окно; законченное остаётся в списке', async () => {
    const world = new RoundsWorld();
    world.add({ role: 'mentor', finished: true });
    world.add({
      ...{ role: 'mentor', subjectId: SUBJECT_2 },
      ...{ streamId: STREAM_2, leftBy: 'stopped' },
    });
    const kit = world.kit();

    const { cards } = dataOf(await open(kit, 0, MENTOR));

    expect(cards).toMatchObject([
      { myRole: 'mentor', subjectName: NAMES[SUBJECT], finished: true },
      { subjectName: NAMES[SUBJECT_2], leftBy: 'stopped', finished: false },
    ]);
    expect(callsOf(kit, 'listStreams')).toEqual([{}]);
  });

  test('анкета курса и чужой круг в отзывы не попадают', async () => {
    const world = new RoundsWorld();
    world.add({ foreign: { occasion: { kind: 'course-wish' } } });
    const id = world.add();

    const { cards } = dataOf(await open(world.kit()));

    expect(cards.map(({ campaignId }) => campaignId)).toEqual([id]);
  });

  test('51 окно: прочитаны оба куска списка, последняя страница — 51-е', async () => {
    const world = new RoundsWorld();
    for (let n = 0; n < 51; n += 1) world.add();
    const kit = world.kit();

    const { page, pages, cards } = dataOf(await open(kit, 99));

    expect([page, pages]).toEqual([10, 11]);
    expect(cards.map(({ campaignId }) => campaignId)).toEqual([askedId(51)]);
    expect(callsOf(kit, 'listRounds')).toMatchObject([
      { offset: 0, askedPersonId: SUBJECT, open: true },
      { offset: 50 },
    ]);
  });

  test('строка ведёт в окно, даже когда адресат один', async () => {
    const world = new RoundsWorld();
    const id = world.add({ leftBy: 'self' });
    const screen = await open(world.kit());

    const outcome = await screen.act({
      ...{ action: 'open', input: { campaignId: id } },
      ...{ revision: 1, trace },
    });

    expect(outcome).toEqual(movedTo('reviewCampaign', { campaignId: id }));
  });

  test('окон нет — пустой список; polis молчит — отказ экрана', async () => {
    const kit = new RoundsWorld().kit();
    expect(dataOf(await open(kit))).toEqual({ page: 0, pages: 1, cards: [] });

    kit.ucs.answer(ListRoundsUcDef, silent);
    expect((await open(kit)).view().status).toBe('refused');
  });
});
