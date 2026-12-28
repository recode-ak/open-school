import { describe, expect, test } from 'bun:test';
import {
  DeclineReturnRequestUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  ReinstateStudentUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ServiceSilent } from '@o-scl/fe-app';
import { TaskCaseHost, userOf, usersFound } from '@o-scl/fe-app/testing';
import {
  LearningUiModuleDef,
  MentoringUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
  ReturnRequestScreenDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { streamsCodes } from '../streams-codes';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import {
  MENTOR,
  progressCalcOf,
  refuse,
  streamId,
  streamOf,
  studentOf,
  subjectContext,
} from '../streams-world.test-kit';
import { ReturnRequestTaskPlugCode } from './return-request-task.pcode';

// Просьба ушедшего вернуться в «Моих задачах» (вклад потоков в место «вид
// задачи»): показ — просьба в списке ждущих потока (`listEnrollmentRequests`
// — чтение ментора: день ухода и прошлый отказ), название потока
// (`getStream`), имя одним `getUsersByIds`, как ушёл и прогресс —
// `getStudentProgress`; дни — коротко по зоне места (на уведомлении зоны нет
// — строк с днями нет). Задачи нет — просьбы нет в списке, чтение списка не
// этому исполнителю или потока нет, `refs` не по схеме; прочий отказ —
// дефект. Решения — `reinstateStudent` с подтверждением и
// `declineReturnRequest` с причиной; заметки — итог с именем, «уже решено»
// по коду, «поток не идёт» — текстом отказа. Тексты карточки и строку
// «Новой задачи» держит снимок карточек бота.

const STREAM = streamId(1);
const RECORD = '00000000-0000-4000-8000-0000000e0888';
const PERSON = '00000000-0000-4000-8000-0000000a0888';
const NAME = 'Тимур Ахметов';
const TITLE = 'Поток 1';
/** Уход: 12.11.2026 05:00 UTC — «12 нояб.» в Asia/Oral. */
const LEFT_AT = Date.UTC(2026, 10, 12, 5);
/** Прошлый отказ: 03.12.2026 05:00 UTC — «3 дек.». */
const DECLINED_AT = Date.UTC(2026, 11, 3, 5);
/** Просьба: 14.12.2026 05:00 UTC. */
const REQUESTED_AT = Date.UTC(2026, 11, 14, 5);
const REFS = { studentId: RECORD, userId: PERSON, streamId: STREAM } as const;

const trace = requestTrace('r-act');

type Seed = {
  readonly lastDecline?: { readonly at: number; readonly reason: string };
  readonly who?: 'self' | 'mentor' | 'platform';
};

/** Ответ `getStudentProgress`: ушедшая запись с тем, кто начал уход, и прогрессом 7 из 20. */
const progressOf = (who: Seed['who']) =>
  ok({
    student: {
      ...studentOf(PERSON, STREAM),
      uuid: RECORD,
      status: 'abandoned' as const,
      outcome: { category: 'abandoned' as const, signs: [] },
      inProgress: false,
      ...(who === undefined
        ? {}
        : {
            abandonDetails: {
              who,
              cause:
                who === 'self'
                  ? ('voluntary' as const)
                  : who === 'platform'
                    ? ('inactivity' as const)
                    : ('by_mentor' as const),
            },
          }),
    },
    progress: progressCalcOf(7, 20),
  });

/** Ждущие потока: чужая заявка раньше и просьба вернуться. */
const listOf = (seed: Seed) =>
  ok({
    requests: [
      {
        studentId: '00000000-0000-4000-8000-0000000e0889',
        userId: '00000000-0000-4000-8000-0000000a0889',
        requestedAt: REQUESTED_AT - 1000,
      },
      {
        studentId: RECORD,
        userId: PERSON,
        requestedAt: REQUESTED_AT,
        return: {
          leftAt: LEFT_AT,
          ...(seed.lastDecline === undefined
            ? {}
            : { lastDecline: seed.lastDecline }),
        },
      },
    ],
  });

/** Мир просьбы: ждёт, пока её не решили (решённую второй раз не решить — как домен). */
const kitOf = (
  seed: Seed = { who: 'platform' },
  refs: Readonly<Record<string, string>> = REFS,
) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.returnRequest, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  let pending = true;
  kit.ucs.answer(ListEnrollmentRequestsUcDef, () =>
    pending ? listOf(seed) : ok({ requests: [] }),
  );
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(streamOf(1, { status: 'active', title: TITLE })),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    usersFound(
      userOf({
        uuid: PERSON,
        name: NAME,
        createdAt: LEFT_AT,
      }),
    ),
  );
  kit.ucs.answer(GetStudentProgressUcDef, () => progressOf(seed.who));
  const decide = (refusal: DomainError) => () => {
    if (!pending) return refuse(refusal);
    pending = false;
    return ok({});
  };
  kit.ucs.answer(
    ReinstateStudentUcDef,
    decide(StudentErrors.NOT_ABANDONED.make()),
  );
  kit.ucs.answer(
    DeclineReturnRequestUcDef,
    decide(StudentErrors.RETURN_NOT_PENDING.make()),
  );
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const caseOf = (screen: Opened) => TaskCaseHost.caseOf(screen.view());

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (
  screen: Opened,
  variant: 'approve' | 'decline',
  extra: { confirmed?: boolean; input?: Record<string, unknown> } = {},
) =>
  screen.act({
    action: `returnRequestTask.${variant}`,
    revision: 1,
    trace,
    ...extra,
  });

describe('просьба вернуться в «Моих задачах» — показ', () => {
  test('перестал учиться: имя, поток, уход по зоне места, прогресс; «Принять» и «Отклонить»; о ком и с какого момента — просьба', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)).toEqual({
      plug: 'returnRequestTask',
      key: STREAM_TASK_KINDS.returnRequest,
      variants: [
        { action: 'returnRequestTask.approve' },
        { action: 'returnRequestTask.decline' },
      ],
      given: { refs: REFS },
      take: { who: PERSON, since: REQUESTED_AT },
      data: {
        streamId: STREAM,
        studentId: RECORD,
        name: NAME,
        streamTitle: TITLE,
        left: { how: 'lapsed', day: '12 нояб.' },
        progress: { completed: 7, total: 20 },
      },
    });
    expect(callsOf(kit, 'listEnrollmentRequests')).toEqual([
      { streamId: STREAM },
    ]);
    expect(callsOf(kit, 'getStudentProgress')).toEqual([{ studentId: RECORD }]);
  });

  test.each([
    ['self', 'self'],
    ['mentor', 'other'],
    [undefined, 'other'],
  ] as const)('ушёл по %s — left.how %s', async (who, how) => {
    const screen = await open(kitOf({ who }));

    expect(caseOf(screen)?.data).toMatchObject({ left: { how } });
  });

  test('О-2. прошлый отказ — день и причина', async () => {
    const screen = await open(
      kitOf({
        who: 'self',
        lastDecline: { at: DECLINED_AT, reason: 'Поток ушёл вперёд' },
      }),
    );

    expect(caseOf(screen)?.data).toMatchObject({
      lastDecline: { day: '3 дек.', reason: 'Поток ушёл вперёд' },
    });
  });

  test('отказ чтения прогресса — без прогресса, уход нейтрально, показ есть', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetStudentProgressUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toEqual({
      streamId: STREAM,
      studentId: RECORD,
      name: NAME,
      streamTitle: TITLE,
      left: { how: 'other', day: '12 нояб.' },
    });
    expect(faultsOf(kit)).toEqual([]);
  });

  test('профиля нет — имя «Студент»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, usersFound());

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({ name: 'Студент' });
  });

  test('уведомление (зоны места нет): строк с днями нет, имя и поток есть', async () => {
    const stub = new ReadStub()
      .answer(
        ListEnrollmentRequestsUcDef,
        listOf({ lastDecline: { at: DECLINED_AT, reason: 'Рано' } }),
      )
      .answer(
        GetStreamUcDef,
        ok(streamOf(1, { status: 'active', title: TITLE })),
      )
      .answer(GetUsersByIdsUcDef, usersFound())
      .answer(GetStudentProgressUcDef, progressOf('platform'));

    const loaded = await new ReturnRequestTaskPlugCode().load({
      host: 'notification',
      given: { refs: REFS },
      read: stub.read,
    });

    expect(loaded?.data).toEqual({
      streamId: STREAM,
      studentId: RECORD,
      name: 'Студент',
      streamTitle: TITLE,
      progress: { completed: 7, total: 20 },
    });
  });

  test('в списке есть заявка с тем же id, но не просьба — задачи нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      ListEnrollmentRequestsUcDef,
      ok({
        requests: [
          { studentId: RECORD, userId: PERSON, requestedAt: REQUESTED_AT },
        ],
      }),
    );

    const screen = await open(kit);

    expect(caseOf(screen)).toBeUndefined();
  });

  test('просьбы нет в списке (решена) — задачи нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(ListEnrollmentRequestsUcDef, ok({ requests: [] }));

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
  });

  test.each<{ error: DomainError }>([
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'canDecideRequests',
        denyMessage: 'Решает ментор потока',
      }),
    },
    { error: StreamErrors.NOT_FOUND.make({ streamId: STREAM }) },
    { error: CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }) },
  ])(
    'отказ чтения списка $error.code — задачи нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(ListEnrollmentRequestsUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(caseOf(screen)).toBeUndefined();
    },
  );

  test('refs не по схеме — задачи нет, ничего не читают', async () => {
    const kit = kitOf(undefined, { studentId: 'не-uuid' });

    const screen = await open(kit);

    expect(caseOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test.each([
    {
      when: 'прочий отказ чтения списка',
      uc: ListEnrollmentRequestsUcDef,
      fault: 'returnRequestTask: отказ чтения заявок SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'returnRequestTask: отказ чтения потока SERVER_INTERNAL',
    },
  ])('$when — дефект: экран задач отказывает', async ({ uc, fault }) => {
    const kit = kitOf();
    kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(faultsOf(kit)).toEqual([fault]);
  });

  test.each([
    ListEnrollmentRequestsUcDef,
    GetStreamUcDef,
    GetStudentProgressUcDef,
  ])('polis молчит, читая $name, — ServiceSilent с его отказом', async (uc) => {
    const kit = kitOf();
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    kit.ucs.answer(uc, refuse(silent));

    await open(kit);

    const [fault] = kit.faults.map(({ error }) => error);
    expect(fault).toBeInstanceOf(ServiceSilent);
    expect(fault).toMatchObject({ refusal: { code: silent.code } });
  });
});

describe('просьба вернуться в «Моих задачах» — решения', () => {
  test('«Принять» — сначала подтверждение (то же, что у экрана просьбы), UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'approve');

    const { confirm } = ReturnRequestScreenDef.actions.approve;
    expect<unknown>(asked).toEqual({ kind: 'confirm', ...confirm });
    expect(callsOf(kit, 'reinstateStudent')).toEqual([]);
  });

  test('«Принять» → «Да» — reinstateStudent с потоком и записью, заметка итога; задача ушла', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'approve', { confirmed: true });

    expect(callsOf(kit, 'reinstateStudent')).toEqual([
      { streamId: STREAM, studentId: RECORD },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `✅ Просьба принята: ${NAME} снова в потоке.`,
    });
    expect(caseOf(screen)).toBeUndefined();
  });

  test('«Отклонить» с причиной — declineReturnRequest с причиной, заметка итога', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'decline', {
      input: { reason: 'Поток ушёл вперёд' },
    });

    expect(callsOf(kit, 'declineReturnRequest')).toEqual([
      { streamId: STREAM, studentId: RECORD, reason: 'Поток ушёл вперёд' },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `❌ Просьба отклонена: ${NAME} получит причину.`,
    });
  });

  test('«Отклонить» без ввода — запрос поля причины, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'decline');

    expect(asked).toMatchObject({ kind: 'rejected' });
    expect(callsOf(kit, 'declineReturnRequest')).toEqual([]);
  });

  const DECIDED = 'ℹ️ Эта задача уже решена.';
  const APPROVE = {
    variant: 'approve',
    uc: ReinstateStudentUcDef,
    extra: { confirmed: true },
  } as const;
  const DECLINE = {
    variant: 'decline',
    uc: DeclineReturnRequestUcDef,
    extra: { input: { reason: 'Рано' } },
  } as const;
  const BOTH = [
    StudentErrors.NOT_FOUND.make(),
    StreamErrors.NOT_FOUND.make({ streamId: STREAM }),
  ];

  test.each([
    ...BOTH.flatMap((error) => [
      { error, note: DECIDED, ...APPROVE },
      { error, note: DECIDED, ...DECLINE },
    ]),
    // Гонка план § 7: задача осталась после возврата кнопкой карточки.
    { error: StudentErrors.NOT_ABANDONED.make(), note: DECIDED, ...APPROVE },
    {
      error: StudentErrors.RETURN_NOT_PENDING.make(),
      note: DECIDED,
      ...DECLINE,
    },
    {
      error: StudentErrors.RETURN_CLOSED.make(),
      note: StudentErrors.RETURN_CLOSED.label,
      ...APPROVE,
    },
  ])(
    'отказ $error.code у варианта $variant — своя заметка, экран на месте',
    async ({ error, note, variant, uc, extra }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(error));
      const screen = await open(kit);

      const outcome = await act(screen, variant, extra);

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note });
    },
  );
});
