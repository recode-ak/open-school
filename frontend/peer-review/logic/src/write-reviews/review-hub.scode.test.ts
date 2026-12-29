import { describe, expect, test } from 'bun:test';
import { GetCampaignRecipientsUcDef } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ReviewHubScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  PEER_A,
  ReviewWorld,
  SCREEN,
  STREAM_1,
  STREAM_2,
  STREAM_3,
  STREAM_TITLE,
  SUBJECT,
  SUBJECT_2,
} from '../peer-review-campaigns.test-kit';
import { PeerReviewTestSet } from '../peer-review-test-set.test-kit';

// Код хаба отзывов: страницы по пять карточек, чтения — только для карточек
// страницы, единственный адресат — в карточке (из него действие `open` ведёт
// сразу на ввод), листание — свой адрес `page ± 1`. Возврат на страницу
// хаба — путь беседы, в код он не входит.

const trace = requestTrace('r-act');

type Hub = DataOf<typeof ReviewHubScreenDef>;

const kitOf = (world: ReviewWorld) =>
  world.serve(new RuntimeKit(PeerReviewTestSet.codes()));

const openHub = (kit: RuntimeKit, page = 0) =>
  kit.runtime.open(ReviewHubScreenDef.at({ page }), RuntimeKit.options());

type Opened = Awaited<ReturnType<typeof openHub>>;

/** Данные готового экрана: отказ загрузки роняет тест до разбора данных. */
const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as Hub;
};

const available = (screen: Opened) =>
  screen
    .view()
    .actions.filter((action) => action.availability.kind === 'available')
    .map((action) => action.name)
    .sort();

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Идентификаторы входов вызовов, отсортированные: порядок чтений не важен. */
const idsOf = (kit: RuntimeKit, uc: string, key: string) =>
  callsOf(kit, uc)
    .map((call) => (call.input as Record<string, string>)[key])
    .sort();

/** Семь кампаний студента: три в потоке 1, две во втором, две в третьем. */
const sevenCampaigns = () => {
  const world = new ReviewWorld();
  const scopes = [
    STREAM_1,
    STREAM_1,
    STREAM_1,
    STREAM_2,
    STREAM_2,
    STREAM_3,
    STREAM_3,
  ];
  const ids = scopes.map((scopeId) => world.add({ scopeId }));
  return { world, ids };
};

describe('хаб отзывов — карточки', () => {
  test('кампаний нет — карточек нет, доступно только «Главное меню»', async () => {
    const kit = kitOf(new ReviewWorld());

    const hub = await openHub(kit);

    expect(hub.view().status).toBe('ready');
    expect(dataOf(hub)).toEqual({ page: 0, pages: 1, cards: [] });
    expect(available(hub)).toEqual(['mainMenu']);
  });

  test('карточка студента — поля кампании, название из getStream, без имени субъекта', async () => {
    const world = new ReviewWorld();
    const id = world.add({ subjectOutcome: 'dropped', daysLeft: 4 });
    const kit = kitOf(world);

    const { cards } = dataOf(await openHub(kit));

    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      campaignId: id,
      no: 1,
      title: STREAM_TITLE,
      context: 'stream_fate',
      myRole: 'subject',
      subjectOutcome: 'dropped',
      done: 0,
      total: 3,
      daysLeft: 4,
      reviewed: false,
    });
    expect(cards[0]?.subjectName).toBeUndefined();
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM_1 },
    ]);
  });

  test('Э-2. окно «ушёл» со снимком «перестал учиться» — leftBy в карточке; без снимка — поля нет', async () => {
    const world = new ReviewWorld();
    world.add({ subjectOutcome: 'dropped', leftBy: 'stopped' });
    world.add({ subjectOutcome: 'dropped' });
    const kit = kitOf(world);

    const { cards } = dataOf(await openHub(kit));

    expect(cards.map((card) => card.leftBy)).toEqual(['stopped', undefined]);
    expect(cards[1] !== undefined && 'leftBy' in cards[1]).toBe(false);
  });

  test('карточка ментора — имя субъекта из getUsersByIds одним запросом', async () => {
    const world = new ReviewWorld();
    world.add({
      myRole: 'mentor',
      subjectId: SUBJECT,
      recipients: [{ userId: SUBJECT }],
    });
    world.add({
      myRole: 'mentor',
      subjectId: SUBJECT_2,
      recipients: [{ userId: SUBJECT_2 }],
    });
    world.add();
    const kit = kitOf(world);

    const { cards } = dataOf(await openHub(kit));

    expect(cards.map((card) => card.subjectName)).toEqual([
      'Иван Студентов',
      'Ольга Студентова',
      undefined,
    ]);
    const users = callsOf(kit, 'getUsersByIds').map((call) => call.input);
    expect(users).toHaveLength(1);
    expect((users[0] as { userIds: string[] }).userIds.sort()).toEqual(
      [SUBJECT, SUBJECT_2].sort(),
    );
  });

  test('имени нет у одного из субъектов — его карточка без имени, у соседа оно есть', async () => {
    const world = new ReviewWorld();
    for (const subjectId of [SUBJECT, SUBJECT_2]) {
      world.add({
        myRole: 'mentor',
        subjectId,
        recipients: [{ userId: subjectId }],
      });
    }
    world.names.delete(SUBJECT);

    const { cards } = dataOf(await openHub(kitOf(world)));

    expect(cards.map((card) => [card.myRole, card.subjectName])).toEqual([
      ['mentor', undefined],
      ['mentor', 'Ольга Студентова'],
    ]);
  });

  test('reviewed — только при done === total > 0', async () => {
    const world = new ReviewWorld();
    world.add({
      recipients: [{ userId: MENTOR, hasMyReview: true }, { userId: PEER_A }],
    });
    world.add({
      recipients: [
        { userId: MENTOR, hasMyReview: true },
        { userId: PEER_A, hasMyReview: true },
      ],
    });
    world.add({ recipients: [] });

    const { cards } = dataOf(await openHub(kitOf(world)));

    expect(cards.map((card) => [card.done, card.total, card.reviewed])).toEqual(
      [
        [1, 2, false],
        [2, 2, true],
        [0, 0, false],
      ],
    );
  });
});

describe('хаб отзывов — страницы', () => {
  test('страница 0 из семи — пять карточек с номерами 1–5, нет «Пред.»', async () => {
    const { world, ids } = sevenCampaigns();

    const hub = await openHub(kitOf(world), 0);

    const data = dataOf(hub);
    expect(data.page).toBe(0);
    expect(data.pages).toBe(2);
    expect(data.cards.map((card) => card.no)).toEqual([1, 2, 3, 4, 5]);
    expect(data.cards.map((card) => card.campaignId)).toEqual(ids.slice(0, 5));
    expect(available(hub)).toEqual(['mainMenu', 'next', 'open']);
  });

  test('страница 1 из семи — две карточки с номерами 6–7, нет «След.»', async () => {
    const { world, ids } = sevenCampaigns();

    const hub = await openHub(kitOf(world), 1);

    const data = dataOf(hub);
    expect(data.page).toBe(1);
    expect(data.cards.map((card) => card.no)).toEqual([6, 7]);
    expect(data.cards.map((card) => card.campaignId)).toEqual(ids.slice(5));
    expect(available(hub)).toEqual(['mainMenu', 'open', 'prev']);
  });

  test('«След.» — moved на страницу + 1', async () => {
    const { world } = sevenCampaigns();
    const hub = await openHub(kitOf(world), 0);

    const outcome = await hub.act({ action: 'next', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN.hub, params: { page: 1 } },
    });
  });

  test('«Пред.» — moved на страницу − 1', async () => {
    const { world } = sevenCampaigns();
    const hub = await openHub(kitOf(world), 1);

    const outcome = await hub.act({ action: 'prev', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN.hub, params: { page: 0 } },
    });
  });

  test('номер за концом — «Пред.» листает от фактического номера', async () => {
    const { world } = sevenCampaigns();
    const hub = await openHub(kitOf(world), 9);

    const outcome = await hub.act({ action: 'prev', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN.hub, params: { page: 0 } },
    });
  });
});

describe('хаб отзывов — чтения страницы', () => {
  test('getStream — по одному разу на различный scopeId показанной страницы', async () => {
    const { world } = sevenCampaigns();
    const kit = kitOf(world);

    await openHub(kit, 0);

    expect(idsOf(kit, 'getStream', 'streamId')).toEqual(
      [STREAM_1, STREAM_2].sort(),
    );
  });

  test('getCampaignRecipients — только для карточек с total === 1, recipientId из ответа', async () => {
    const world = new ReviewWorld();
    world.add();
    const single = world.add({
      myRole: 'mentor',
      recipients: [{ userId: SUBJECT }],
    });
    const none = world.add({ recipients: [] });
    const kit = kitOf(world);

    const { cards } = dataOf(await openHub(kit));

    expect(callsOf(kit, 'getCampaignRecipients').map((c) => c.input)).toEqual([
      { campaignId: single },
    ]);
    expect(cards.map((card) => card.recipientId)).toEqual([
      undefined,
      SUBJECT,
      undefined,
    ]);
    expect(cards[2]?.campaignId).toBe(none);
  });
});

describe('хаб отзывов — чтения разом', () => {
  /** Две карточки ментора в разных потоках, у каждой единственный адресат. */
  const twoStreams = () => {
    const world = new ReviewWorld();
    const [first, second] = [STREAM_1, STREAM_2].map((scopeId) =>
      world.add({
        scopeId,
        myRole: 'mentor',
        recipients: [{ userId: SUBJECT }],
      }),
    ) as [string, string];
    return { world, first, second };
  };

  test('потоки, адресаты и имена уходят, не дожидаясь друг друга', async () => {
    const { world, first, second } = twoStreams();
    const kit = kitOf(world);
    kit.ucs.hold(GetStreamUcDef);
    kit.ucs.hold(GetUsersByIdsUcDef);
    kit.ucs.hold(GetCampaignRecipientsUcDef);

    void openHub(kit);
    await Bun.sleep(0);

    expect(callsOf(kit, 'getUsersByIds')).toHaveLength(1);
    expect(idsOf(kit, 'getStream', 'streamId')).toEqual(
      [STREAM_1, STREAM_2].sort(),
    );
    expect(idsOf(kit, 'getCampaignRecipients', 'campaignId')).toEqual(
      [first, second].sort(),
    );
  });

  test('отказов несколько — экран отвечает первым по порядку карточек', async () => {
    const recipientsFirst = twoStreams();
    recipientsFirst.world.deny(recipientsFirst.first);
    recipientsFirst.world.streams.delete(STREAM_2);
    const streamFirst = twoStreams();
    streamFirst.world.streams.delete(STREAM_1);
    streamFirst.world.deny(streamFirst.second);

    const views = [
      await openHub(kitOf(recipientsFirst.world)),
      await openHub(kitOf(streamFirst.world)),
    ].map((hub) => hub.view());

    expect(views).toMatchObject([
      { status: 'refused', refusal: { code: 'ACCESS_DENIED' } },
      { status: 'refused', refusal: { code: 'STREAM_NOT_FOUND' } },
    ]);
  });
});

describe('хаб отзывов — действия', () => {
  test('open при нескольких адресатах — переход на кампанию', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    const hub = await openHub(kitOf(world));

    const outcome = await hub.act({
      action: 'open',
      input: { campaignId: id },
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN.campaign, params: { campaignId: id } },
    });
  });

  test('open при единственном адресате — сразу ввод отзыва ему', async () => {
    const world = new ReviewWorld();
    const id = world.add({
      myRole: 'mentor',
      recipients: [{ userId: SUBJECT }],
    });
    const hub = await openHub(kitOf(world));

    const outcome = await hub.act({
      action: 'open',
      input: { campaignId: id },
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({
      kind: 'moved',
      address: {
        screen: SCREEN.input,
        params: { campaignId: id, recipientId: SUBJECT },
      },
    });
  });
});

describe('хаб отзывов — двери без параметров', () => {
  test.each([['mainMenu', { kind: 'exited', exit: 'mainMenu' }]] as const)(
    'дверь «%s» → выход',
    async (action, expected) => {
      const screen = await openHub(kitOf(new ReviewWorld()));

      expect(await screen.act({ action, revision: 1, trace })).toEqual(
        expected,
      );
    },
  );
});
