import { describe, expect, test } from 'bun:test';
import {
  GetMyCampaignsUcDef,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import { MyTasksScreenDef, StreamsUiModuleDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  type CampaignSpec,
  MENTOR,
  NAMES,
  ReviewWorld,
  refuse,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-campaigns.test-kit';
import { peerReviewCodes } from '../peer-review-codes';

// Дело ментора «Отзыв о подопечном» в «Моих задачах» (вклад отзывов в место
// «вид дела»): показ — своё живое окно из `getMyCampaigns` (по потоку
// задачи), название потока и имя подопечного; «о ком» — подопечный, «⏳
// Ждёт» нет. Чем кончилась учёба — снимок окна (`FateEnding`). Дела нет —
// отзыв написан, окна нет среди моих (закрыто или чужое), роль не ментор,
// гость, `refs` не по схеме; прочий отказ и отказ `getStream` — дефект.
// «✍️ Написать отзыв» — переход на ввод отзыва подопечному, UC не вызван.
// Хозяин места — подставной (`TaskCaseHost`).

const SUBJECT_NAME = NAMES[SUBJECT] as string;
const EFFECT =
  'откроется ввод отзыва; пока окно открыто, текст можно переписать';
const ASK =
  'Напиши, что получалось и над чем стоит поработать. Отзыв открыт: в профиле подопечного его увидят все — и сам подопечный.';

const trace = requestTrace('r-act');

/** Окно ментора о подопечном: один адресат — подопечный, отзыва ещё нет. */
const MENTOR_WINDOW: CampaignSpec = {
  myRole: 'mentor',
  recipients: [{ userId: SUBJECT }],
  moduleOutcome: 'advanced',
  daysLeft: 5,
};

const refsOf = (campaignId: string) => ({
  campaignId,
  streamId: STREAM_1,
  subjectId: SUBJECT,
});

/** Мир дела: окно `spec` в мире ментора; задача — по этому окну, если `refs` не заданы. */
const worldOf = (spec: CampaignSpec = MENTOR_WINDOW) => {
  const world = new ReviewWorld();
  const id = world.add(spec);
  const kitOf = (refs: Readonly<Record<string, string>> = refsOf(id)) =>
    world.serve(
      new RuntimeKit(
        TaskCaseHost.codes(
          { kind: PEER_REVIEW_TASK_KINDS.mentorReview, refs },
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
        uuid: MENTOR,
        hasRole: () => false,
        isSchoolMentor: () => true,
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

describe('дело «Отзыв о подопечном» в «Моих задачах» — показ', () => {
  test('З-2. живое окно, ментор не написал: «что случилось» с именем, потоком и итогом, строки, «Новое дело», вариант «✍️ Написать отзыв — что будет»; о ком — подопечный, «Ждёт» нет', async () => {
    const { id, kitOf } = worldOf();
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'mentorReviewTask',
        key: PEER_REVIEW_TASK_KINDS.mentorReview,
        texts: {
          title: `✍️ ${SUBJECT_NAME} — учёба в потоке «${STREAM_TITLE}» закончилась: модуль пройден`,
          lines: [ASK],
          facts: ['📅 Окно закроется через 5 дн.'],
          notice: `отзыв о подопечном — ${SUBJECT_NAME}, окно открыто 5 дн`,
        },
        variants: [
          {
            action: 'mentorReviewTask.write',
            label: '✍️ Написать отзыв',
            effect: EFFECT,
          },
        ],
        given: { refs: refsOf(id) },
        take: { who: SUBJECT },
        data: {
          campaignId: id,
          subjectId: SUBJECT,
          name: SUBJECT_NAME,
          streamTitle: STREAM_TITLE,
          ending: ': модуль пройден',
          daysLeft: 5,
        },
      },
    });
    expect(callsOf(kit, 'getMyCampaigns')).toEqual([
      { filter: { scopeId: STREAM_1 } },
    ]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM_1 }]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [SUBJECT] }]);
  });

  test.each([
    {
      when: 'итог модуля «пройден, но не освоен»',
      fate: { moduleOutcome: 'not_advanced' as const },
      ending: ': модуль пройден, но не освоен',
    },
    {
      when: 'итог модуля «не пройден»',
      fate: { moduleOutcome: 'unfinished' as const },
      ending: ': модуль не пройден',
    },
    {
      when: 'подопечный покинул учёбу сам',
      fate: { leftBy: 'self' as const },
      ending: ': студент покинул учёбу',
    },
    {
      when: 'подопечный перестал учиться',
      fate: { leftBy: 'stopped' as const },
      ending: ': студент перестал учиться',
    },
    { when: 'снимка нет (окно до выпуска)', fate: {}, ending: '' },
  ])('З-2. $when — хвост первой строки', async ({ fate, ending }) => {
    const { kitOf } = worldOf({
      myRole: 'mentor',
      recipients: [{ userId: SUBJECT }],
      ...fate,
    });

    const screen = await open(kitOf());

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          title: `✍️ ${SUBJECT_NAME} — учёба в потоке «${STREAM_TITLE}» закончилась${ending}`,
        },
        data: { ending },
      },
    });
  });

  test('З-2. профиля подопечного нет — «Студент» в текстах, показ есть', async () => {
    const { world, kitOf } = worldOf();
    world.names.delete(SUBJECT);
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          notice: 'отзыв о подопечном — Студент, окно открыто 5 дн',
        },
        data: { name: 'Студент' },
      },
    });
    expect(faultsOf(kit)).toEqual([]);
  });

  test('З-2. ментор уже написал — дела нет', async () => {
    const { kitOf } = worldOf({
      ...MENTOR_WINDOW,
      recipients: [{ userId: SUBJECT, hasMyReview: true }],
    });

    const screen = await open(kitOf());

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-2. окно закрылось — карточки среди моих нет: дела нет', async () => {
    const { world, id, kitOf } = worldOf();
    world.close(id);

    const screen = await open(kitOf());

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-2. задача о чужом окне — среди моих его нет: дела нет', async () => {
    const { kitOf } = worldOf();

    const screen = await open(
      kitOf(refsOf('00000000-0000-4000-8000-0000000c0099')),
    );

    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-2. роль в окне — субъект, не ментор: дела нет', async () => {
    const { kitOf } = worldOf({ ...MENTOR_WINDOW, myRole: 'subject' });

    const screen = await open(kitOf());

    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-2. отказ UNAUTHORIZED (гость) — дела нет, экран открыт', async () => {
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

  test('З-2. refs не по схеме вида — дела нет, ничего не читают', async () => {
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
      fault: 'mentorReviewTask: отказ чтения окон SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'mentorReviewTask: отказ чтения потока SERVER_INTERNAL',
    },
  ])(
    'З-2. $when — дефект: экран задач отказывает целиком',
    async ({ uc, fault }) => {
      const { kitOf } = worldOf();
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

      const screen = await open(kit);

      expect(screen.view().status).toBe('refused');
      expect(faultsOf(kit)).toEqual([fault]);
    },
  );

  test('З-2. отказ чтения профилей — «Студент», показ есть', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: { data: { name: 'Студент' } },
    });
    expect(faultsOf(kit)).toEqual([]);
  });
});

describe('дело «Отзыв о подопечном» — «✍️ Написать отзыв»', () => {
  test('З-2. «✍️ Написать отзыв» — переход на ввод отзыва подопечному в этом окне, UC не вызван', async () => {
    const { id, kitOf } = worldOf();
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await screen.act({
      action: 'mentorReviewTask.write',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('reviewInput', { campaignId: id, recipientId: SUBJECT }),
    );
    expect(kit.ucs.calls).toHaveLength(before);
  });
});
