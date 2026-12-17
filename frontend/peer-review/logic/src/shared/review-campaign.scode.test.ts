import { describe, expect, test } from 'bun:test';
import { ReviewCampaignScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  campaignId,
  MENTOR,
  NAMES,
  PEER_A,
  PEER_B,
  ReviewWorld,
  SCREEN,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-campaigns.test-kit';
import { PeerReviewTestSet } from '../peer-review-test-set.test-kit';

// Код кампании отзывов: адрес недоверенный — первым читаются адресаты, и
// отказ (`NOT_FOUND` или `ACCESS_DENIED`) даёт один и тот же `missing` без
// чтения названия и имён. Закрытое окно — `closed`, строк нет.

const trace = requestTrace('r-act');

type Campaign = DataOf<typeof ReviewCampaignScreenDef>;

const kitOf = (world: ReviewWorld) =>
  world.serve(new RuntimeKit(PeerReviewTestSet.codes()));

const openCampaign = (kit: RuntimeKit, id: string) =>
  kit.runtime.open(
    ReviewCampaignScreenDef.at({ campaignId: id }),
    RuntimeKit.options(),
  );

type Opened = Awaited<ReturnType<typeof openCampaign>>;

/** Данные готового экрана: отказ загрузки роняет тест до разбора данных. */
const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as Campaign;
};

const available = (screen: Opened) =>
  screen
    .view()
    .actions.filter((action) => action.availability.kind === 'available')
    .map((action) => action.name)
    .sort();

const ucNames = (kit: RuntimeKit) => kit.ucs.names();

describe('кампания отзывов — данные окна', () => {
  test('студент: ментор и два одногруппника — роль, имя и ✅ по порядку ответа', async () => {
    const world = new ReviewWorld();
    const id = world.add({
      subjectOutcome: 'completed_not_passed',
      daysLeft: 3,
      recipients: [
        { userId: MENTOR },
        { userId: PEER_A, hasMyReview: true },
        { userId: PEER_B },
      ],
    });

    const data = dataOf(await openCampaign(kitOf(world), id));

    expect(data.status).toBe('open');
    expect(data.campaign).toMatchObject({
      title: STREAM_TITLE,
      context: 'stream_fate',
      myRole: 'subject',
      subjectOutcome: 'completed_not_passed',
      done: 1,
      total: 3,
      daysLeft: 3,
    });
    expect(data.campaign?.recipients).toMatchObject([
      {
        userId: MENTOR,
        name: NAMES[MENTOR],
        role: 'mentor',
        hasMyReview: false,
      },
      {
        userId: PEER_A,
        name: NAMES[PEER_A],
        role: 'student',
        hasMyReview: true,
      },
      {
        userId: PEER_B,
        name: NAMES[PEER_B],
        role: 'student',
        hasMyReview: false,
      },
    ]);
  });

  test('автор — ментор: адресат — студент, имя субъекта окна из getUsersByIds', async () => {
    const world = new ReviewWorld();
    const id = world.add({
      myRole: 'mentor',
      subjectId: SUBJECT,
      subjectOutcome: 'dropped',
      recipients: [{ userId: SUBJECT }],
    });

    const data = dataOf(await openCampaign(kitOf(world), id));

    expect(data.campaign).toMatchObject({
      myRole: 'mentor',
      subjectName: NAMES[SUBJECT],
      subjectOutcome: 'dropped',
    });
    expect(data.campaign?.recipients).toMatchObject([
      { userId: SUBJECT, role: 'student' },
    ]);
  });

  test.each([
    { leftBy: 'stopped' as const, expected: { leftBy: 'stopped' } },
    { leftBy: 'self' as const, expected: { leftBy: 'self' } },
  ])(
    'Э-2. окно «ушёл» со снимком $leftBy — кто закончил учёбу в данных окна',
    async ({ leftBy, expected }) => {
      const world = new ReviewWorld();
      const id = world.add({ subjectOutcome: 'dropped', leftBy });

      const data = dataOf(await openCampaign(kitOf(world), id));

      expect(data.campaign).toMatchObject(expected);
    },
  );

  test('Э-2. окно без снимка — поля leftBy нет', async () => {
    const world = new ReviewWorld();
    const id = world.add({ subjectOutcome: 'dropped' });

    const data = dataOf(await openCampaign(kitOf(world), id));

    expect(data.campaign !== undefined && 'leftBy' in data.campaign).toBe(
      false,
    );
  });

  test('адресат без профиля — name не задан, строка остаётся с подписью «Адресат»; подпись остальных — имя', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    world.names.delete(PEER_B);

    const recipients = dataOf(await openCampaign(kitOf(world), id)).campaign
      ?.recipients;

    expect(recipients).toHaveLength(3);
    expect(recipients?.[2]?.userId).toBe(PEER_B);
    expect(recipients?.[2]?.name).toBeUndefined();
    // `NAMES[…]` — `string | undefined`: ожидание шире полученного.
    const labels: (string | undefined)[] | undefined = recipients?.map(
      (row) => row.label,
    );
    expect(labels).toEqual([NAMES[MENTOR], NAMES[PEER_A], 'Адресат']);
  });

  test('читаются поток кампании и имена: getStream по scopeId, getUsersByIds содержит адресатов', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    const kit = kitOf(world);

    await openCampaign(kit, id);

    const streams = kit.ucs.calls.filter((call) => call.uc === 'getStream');
    const users = kit.ucs.calls.filter((call) => call.uc === 'getUsersByIds');
    expect(streams.map((call) => call.input)).toEqual([{ streamId: STREAM_1 }]);
    expect(users).toHaveLength(1);
    expect(users.map((call) => call.input)).toEqual([
      { userIds: expect.arrayContaining([MENTOR, PEER_A, PEER_B]) },
    ]);
  });

  test('строки open — адресаты окна, ключ — userId', async () => {
    const world = new ReviewWorld();
    const id = world.add();

    const screen = await openCampaign(kitOf(world), id);

    const open = screen.view().actions.find((action) => action.name === 'open');
    expect(open?.rows?.map((row) => row.value)).toEqual([
      MENTOR,
      PEER_A,
      PEER_B,
    ]);
    expect(available(screen)).toEqual(['hub', 'open']);
  });
});

describe('кампания отзывов — состояния окна', () => {
  test('daysLeft 0 — closed без данных: строк нет, доступен только hub', async () => {
    const world = new ReviewWorld();
    const id = world.add({ daysLeft: 0 });

    const screen = await openCampaign(kitOf(world), id);

    expect(dataOf(screen)).toEqual({ status: 'closed' });
    expect(available(screen)).toEqual(['hub']);
  });

  test('кампании нет (NOT_FOUND) — missing, название и имена не читаются, доступен только hub', async () => {
    const kit = kitOf(new ReviewWorld());

    const screen = await openCampaign(kit, campaignId(77));

    expect(dataOf(screen)).toEqual({ status: 'missing' });
    expect(ucNames(kit)).not.toContain('getStream');
    expect(ucNames(kit)).not.toContain('getUsersByIds');
    expect(available(screen)).toEqual(['hub']);
  });

  test('чужая кампания (ACCESS_DENIED) — тот же missing, что и несуществующая', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    world.deny(id);
    const kit = kitOf(world);

    const screen = await openCampaign(kit, id);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).toEqual({ status: 'missing' });
    expect(ucNames(kit)).not.toContain('getStream');
    expect(ucNames(kit)).not.toContain('getUsersByIds');
    expect(available(screen)).toEqual(['hub']);
  });

  test('адресаты есть, живой кампании в «моих» нет при daysLeft > 0 — missing', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    world.hideCard(id);

    const screen = await openCampaign(kitOf(world), id);

    expect(dataOf(screen)).toEqual({ status: 'missing' });
    expect(available(screen)).toEqual(['hub']);
  });
});

describe('кампания отзывов — переходы', () => {
  test('open — ввод отзыва выбранному адресату строки', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    const screen = await openCampaign(kitOf(world), id);

    const outcome = await screen.act({
      action: 'open',
      input: { userId: PEER_A },
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({
      kind: 'moved',
      address: {
        screen: SCREEN.input,
        params: { campaignId: id, recipientId: PEER_A },
      },
    });
  });

  test('hub — хаб с первой страницы', async () => {
    const world = new ReviewWorld();
    const id = world.add();
    const screen = await openCampaign(kitOf(world), id);

    const outcome = await screen.act({ action: 'hub', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN.hub, params: { page: 0 } },
    });
  });
});
