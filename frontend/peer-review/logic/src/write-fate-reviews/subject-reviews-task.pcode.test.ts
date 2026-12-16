import { describe, expect, test } from 'bun:test';
import {
  GetMyCampaignsUcDef,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import { MyTasksScreenDef, StreamsUiModuleDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  type CampaignSpec,
  MENTOR,
  PEER_A,
  PEER_B,
  ReviewWorld,
  refuse,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-campaigns.test-kit';
import { peerReviewCodes } from '../peer-review-codes';

// Дело студента «Отзывы после потока» в «Моих задачах» (вклад отзывов в
// место «вид дела»): показ — своё живое окно из `getMyCampaigns` (по потоку
// задачи) и название потока; дело о себе — без «о ком» и «⏳ Ждёт».
// Первая строка — чем кончилась учёба (снимок окна, `FateEnding`); строка
// «кому писать» и «Новое дело» — по числу адресатов: несколько — ментору и
// соученикам, один — ментору. Дела нет — написано всем, окна нет среди моих,
// роль не субъект, гость; прочий отказ окон и отказ `getStream` — дефект.
// «✍️ Написать отзывы» — переход на окно отзывов, UC не вызван. Хозяин места —
// подставной.

const ASK_MANY =
  'Напиши ментору и тем, кто учился с тобой, что было полезно и что мешало. Отзывы открыты: их увидят адресат и все, кто откроет его профиль.';
const ASK_ONE =
  'Напиши ментору, что было полезно и что мешало. Отзыв открыт: его увидят ментор и все, кто откроет его профиль.';
const EFFECT = 'откроется список, кому можно написать';

const trace = requestTrace('r-act');

/** Окно субъекта: ментор и два соученика, одному уже написано. */
const SUBJECT_WINDOW: CampaignSpec = {
  myRole: 'subject',
  recipients: [
    { userId: MENTOR },
    { userId: PEER_A, hasMyReview: true },
    { userId: PEER_B },
  ],
  moduleOutcome: 'advanced',
  daysLeft: 6,
};

const refsOf = (campaignId: string) => ({
  campaignId,
  streamId: STREAM_1,
  subjectId: SUBJECT,
});

const worldOf = (spec: CampaignSpec = SUBJECT_WINDOW) => {
  const world = new ReviewWorld();
  const id = world.add(spec);
  const kitOf = (refs: Readonly<Record<string, string>> = refsOf(id)) =>
    world.serve(
      new RuntimeKit(
        TaskCaseHost.codes(
          { kind: PEER_REVIEW_TASK_KINDS.subjectReviews, refs },
          peerReviewCodes(),
          [StreamsUiModuleDef],
        ),
      ),
    );
  return { world, id, kitOf };
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options({
      subject: {
        uuid: SUBJECT,
        hasRole: () => false,
        isSchoolMentor: () => false,
        isSchoolOrganizer: () => false,
        isAdmin: () => false,
      },
    }),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const cardOf = (screen: Opened) =>
  (screen.view().data as DataOf<typeof MyTasksScreenDef>).card;

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('дело «Отзывы после потока» в «Моих задачах» — показ', () => {
  test('З-3. живое окно, написано 1 из 3: первая строка — итог, строки «кому писать», «Написано», срок, «Новое дело» про отзывы, вариант «✍️ Написать отзывы»; дело о себе', async () => {
    const { id, kitOf } = worldOf();
    const kit = kitOf();

    const screen = await open(kit);

    const ending = `✍️ Учёба в потоке «${STREAM_TITLE}» закончилась: модуль пройден`;
    const notice = `учёба в потоке «${STREAM_TITLE}» закончилась — напиши отзывы, окно открыто 6 дн`;
    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'subjectReviewsTask',
        key: PEER_REVIEW_TASK_KINDS.subjectReviews,
        texts: {
          title: ending,
          lines: [
            ASK_MANY,
            '✍️ Написано: 1 из 3',
            '📅 Окно закроется через 6 дн.',
          ],
          notice,
        },
        variants: [
          {
            action: 'subjectReviewsTask.write',
            label: '✍️ Написать отзывы',
            effect: EFFECT,
          },
        ],
        given: { refs: refsOf(id) },
        take: {},
        data: {
          campaignId: id,
          streamTitle: STREAM_TITLE,
          endingLine: ending,
          askLine: ASK_MANY,
          done: 1,
          total: 3,
          daysLeft: 6,
          noticeLine: notice,
        },
      },
    });
    expect(callsOf(kit, 'getMyCampaigns')).toEqual([
      { filter: { scopeId: STREAM_1 } },
    ]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM_1 }]);
  });

  test('З-3. адресат один — ментор (ушёл сам): «Ты покинул учёбу…», «Напиши ментору…», «Новое дело» — «напиши отзыв ментору»', async () => {
    const { kitOf } = worldOf({
      myRole: 'subject',
      subjectOutcome: 'dropped',
      leftBy: 'self',
      recipients: [{ userId: MENTOR }],
      daysLeft: 7,
    });

    const screen = await open(kitOf());

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          title: `✍️ Ты покинул учёбу в потоке «${STREAM_TITLE}»`,
          lines: [
            ASK_ONE,
            '✍️ Написано: 0 из 1',
            '📅 Окно закроется через 7 дн.',
          ],
          notice: `учёба в потоке «${STREAM_TITLE}» закончилась — напиши отзыв ментору, окно открыто 7 дн`,
        },
      },
    });
  });

  test('З-3. написано всем — дела нет', async () => {
    const { kitOf } = worldOf({
      ...SUBJECT_WINDOW,
      recipients: [
        { userId: MENTOR, hasMyReview: true },
        { userId: PEER_A, hasMyReview: true },
        { userId: PEER_B, hasMyReview: true },
      ],
    });

    const screen = await open(kitOf());

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-3. окно закрылось — карточки среди моих нет: дела нет', async () => {
    const { world, id, kitOf } = worldOf();
    world.close(id);

    const screen = await open(kitOf());

    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-3. роль в окне — ментор, не субъект: дела нет', async () => {
    const { kitOf } = worldOf({ ...SUBJECT_WINDOW, myRole: 'mentor' });

    const screen = await open(kitOf());

    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-3. отказ UNAUTHORIZED (гость) — дела нет, экран открыт', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf();
    kit.ucs.answer(
      GetMyCampaignsUcDef,
      refuse(CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' })),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toBeUndefined();
    expect(faultsOf(kit)).toEqual([]);
  });

  test('З-3. refs не по схеме вида — дела нет, ничего не читают', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf({ campaignId: 'не-uuid' });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test.each([
    {
      when: 'прочий отказ чтения окон',
      uc: GetMyCampaignsUcDef,
      fault: 'subjectReviewsTask: отказ чтения окон SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'subjectReviewsTask: отказ чтения потока SERVER_INTERNAL',
    },
  ] as const)(
    'З-3. $when — дефект: экран задач отказывает целиком',
    async ({ uc, fault }) => {
      const { kitOf } = worldOf();
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

      const screen = await open(kit);

      expect(screen.view().status).toBe('refused');
      expect(faultsOf(kit)).toEqual([fault]);
    },
  );
});

describe('дело «Отзывы после потока» — «✍️ Написать отзывы»', () => {
  test('З-3. «✍️ Написать отзывы» — переход на окно отзывов, UC не вызван', async () => {
    const { id, kitOf } = worldOf();
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await screen.act({
      action: 'subjectReviewsTask.write',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('reviewCampaign', { campaignId: id }));
    expect(kit.ucs.calls).toHaveLength(before);
  });
});
