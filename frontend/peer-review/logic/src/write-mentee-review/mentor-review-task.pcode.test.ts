import { describe, expect, test } from 'bun:test';
import {
  GetMyCampaignsUcDef,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ServiceSilent } from '@o-scl/fe-app';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import { MyTasksScreenDef, StreamsUiModuleDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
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

// Задача ментора «Отзыв о подопечном» в «Моих задачах» (вклад отзывов в место
// «вид задачи»): показ — своё живое окно из `getMyCampaigns` (по потоку
// задачи), название потока и имя подопечного; «о ком» — подопечный, «⏳
// Ждёт» нет. Чем кончилась учёба — снимок окна (`FateEnding`). Задачи нет —
// отзыв написан, окна нет среди моих (закрыто или чужое), роль не ментор,
// гость, `refs` не по схеме; прочий отказ и отказ `getStream` — дефект.
// «✍️ Написать отзыв» — переход на ввод отзыва подопечному, UC не вызван.
// Хозяин места — подставной (`TaskCaseHost`); тексты карточки и строку
// «Новой задачи» держит снимок карточек бота — здесь показ без текстов.

const SUBJECT_NAME = NAMES[SUBJECT] as string;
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

/** Мир задачи: окно `spec` в мире ментора; задача — по этому окну, если `refs` не заданы. */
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
        isModerator: () => false,
      },
    }),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const caseOf = (screen: Opened) => TaskCaseHost.caseOf(screen.view());

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('задача «Отзыв о подопечном» в «Моих задачах» — показ', () => {
  test('З-2. живое окно, ментор не написал: данные — имя подопечного, поток, итог, срок; вариант «Написать отзыв»; о ком — подопечный, «Ждёт» нет', async () => {
    const { id, kitOf } = worldOf();
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)).toEqual({
      plug: 'mentorReviewTask',
      key: PEER_REVIEW_TASK_KINDS.mentorReview,
      variants: [{ action: 'mentorReviewTask.write' }],
      given: { refs: refsOf(id) },
      take: { who: SUBJECT },
      data: {
        campaignId: id,
        subjectId: SUBJECT,
        name: SUBJECT_NAME,
        streamTitle: STREAM_TITLE,
        ending: 'advanced',
        daysLeft: 5,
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
      ending: 'not_advanced',
    },
    {
      when: 'итог модуля «не пройден»',
      fate: { moduleOutcome: 'unfinished' as const },
      ending: 'unfinished',
    },
    {
      when: 'подопечный покинул учёбу сам',
      fate: { leftBy: 'self' as const },
      ending: 'self',
    },
    {
      when: 'подопечный перестал учиться',
      fate: { leftBy: 'stopped' as const },
      ending: 'stopped',
    },
    { when: 'снимка нет (окно до выпуска)', fate: {}, ending: undefined },
  ])('З-2. $when — признак первой строки', async ({ fate, ending }) => {
    const { kitOf } = worldOf({
      myRole: 'mentor',
      recipients: [{ userId: SUBJECT }],
      ...fate,
    });

    const screen = await open(kitOf());

    expect(
      (caseOf(screen)?.data as { readonly ending?: string } | undefined)
        ?.ending,
    ).toBe(ending);
  });

  test('З-2. профиля подопечного нет — имя «Студент», показ есть', async () => {
    const { world, kitOf } = worldOf();
    world.names.delete(SUBJECT);
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({ name: 'Студент' });
    expect(faultsOf(kit)).toEqual([]);
  });

  test('З-2. ментор уже написал — задачи нет', async () => {
    const { kitOf } = worldOf({
      ...MENTOR_WINDOW,
      recipients: [{ userId: SUBJECT, hasMyReview: true }],
    });

    const screen = await open(kitOf());

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
  });

  test('З-2. окно закрылось — карточки среди моих нет: задачи нет', async () => {
    const { world, id, kitOf } = worldOf();
    world.close(id);

    const screen = await open(kitOf());

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
  });

  test('З-2. задача о чужом окне — среди моих его нет: задачи нет', async () => {
    const { kitOf } = worldOf();

    const screen = await open(
      kitOf(refsOf('00000000-0000-4000-8000-0000000c0099')),
    );

    expect(caseOf(screen)).toBeUndefined();
  });

  test('З-2. роль в окне — субъект, не ментор: задачи нет', async () => {
    const { kitOf } = worldOf({ ...MENTOR_WINDOW, myRole: 'subject' });

    const screen = await open(kitOf());

    expect(caseOf(screen)).toBeUndefined();
  });

  test('З-2. отказ UNAUTHORIZED (гость) — задачи нет, экран открыт', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf();
    kit.ucs.answer(
      GetMyCampaignsUcDef,
      refuse(CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' })),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
    expect(faultsOf(kit)).toEqual([]);
  });

  test('З-2. refs не по схеме вида — задачи нет, ничего не читают', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf({ campaignId: 'не-uuid' });

    const screen = await open(kit);

    expect(caseOf(screen)).toBeUndefined();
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

  test('polis молчит — ServiceSilent с его отказом', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf();
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    kit.ucs.answer(GetStreamUcDef, refuse(silent));

    await open(kit);

    const [fault] = kit.faults.map(({ error }) => error);
    expect(fault).toBeInstanceOf(ServiceSilent);
    expect(fault).toMatchObject({ refusal: { code: silent.code } });
  });

  test('З-2. отказ чтения профилей — имя «Студент», показ есть', async () => {
    const { kitOf } = worldOf();
    const kit = kitOf();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({ name: 'Студент' });
    expect(faultsOf(kit)).toEqual([]);
  });
});

describe('задача «Отзыв о подопечном» — «✍️ Написать отзыв»', () => {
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
