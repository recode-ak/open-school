import { describe, expect, test } from 'bun:test';
import {
  ApproveEnrollmentRequestUcDef,
  DeclineEnrollmentRequestUcDef,
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import {
  EnrollmentRequestScreenDef,
  LearningUiModuleDef,
  MentoringUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { streamsCodes } from '../streams-codes';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import {
  MENTOR,
  refuse,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';
import { EnrollmentRequestTaskPlugCode } from './enrollment-request-task.pcode';

// Заявка в идущий поток в «Моих задачах» (вклад потоков в место «вид дела»):
// показ — заявка в списке ждущих потока (`listEnrollmentRequests` — чтение
// ментора, как у экрана заявки), название потока (`getStream`) и имя
// подавшего одним `getUsersByIds`; «о ком» и «с какого момента» — `take`.
// Дела нет — заявки нет в списке (решена), чтение списка не этому
// исполнителю или потока нет, `refs` не по схеме; прочий отказ — дефект.
// Решения — UC потоков (право и правила — домен потоков), подтверждение
// «Принять» — то же, что у экрана заявки; заметки — итог с именем и «уже
// решено» по коду. Хозяин места — подставной (`TaskCaseHost`). Анкета
// подавшего (`getRequestQuestionnaire` — право ментора у желаний) — сведения
// рядом с делом: есть — строка и переход «📝 Анкета», нет или отказ чтения —
// карточка без них; на уведомлении и без дела не читается.

const STREAM = streamId(1);
const REQUEST = '00000000-0000-4000-8000-0000000e0777';
const APPLICANT = '00000000-0000-4000-8000-0000000a0777';
const NAME = 'Алия Студентова';
const TITLE = 'Поток 1';
/** Подача заявки: 05.10.2026 09:35 UTC. */
const REQUESTED_AT = Date.UTC(2026, 9, 5, 9, 35);
const REFS = {
  studentId: REQUEST,
  userId: APPLICANT,
  streamId: STREAM,
} as const;

const trace = requestTrace('r-act');

/** Анкета курса подавшего — ответ `getRequestQuestionnaire`. */
const ANSWERS = {
  questionnaireId: '00000000-0000-4000-8000-000000000042',
  courseId: '00000000-0000-4000-8000-0000000c0001',
  completedAt: REQUESTED_AT - 60_000,
  answers: [{ question: 'Какой у тебя опыт?', choices: ['Новичок'] }],
};
const LINE = '📝 Анкета курса заполнена';

/**
 * Мир заявки: ждущая заявка в списке потока, пока её не решили (решённую
 * второй раз не решить — как домен); профиль подавшего; поток идёт.
 */
const kitOf = (refs: Readonly<Record<string, string>> = REFS) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.enrollmentRequest, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  let pending = true;
  kit.ucs.answer(ListEnrollmentRequestsUcDef, () =>
    ok({
      requests: pending
        ? [
            {
              studentId: '00000000-0000-4000-8000-0000000e0778',
              userId: '00000000-0000-4000-8000-0000000a0778',
              requestedAt: REQUESTED_AT - 1000,
            },
            {
              studentId: REQUEST,
              userId: APPLICANT,
              requestedAt: REQUESTED_AT,
            },
          ]
        : [],
    }),
  );
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(streamOf(1, { status: 'active', title: TITLE })),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    ok([
      {
        uuid: APPLICANT,
        name: NAME,
        telegramId: 4_000_000_101,
        roles: ['GUEST'],
        createdAt: REQUESTED_AT,
        updatedAt: REQUESTED_AT,
        version: 1,
      },
    ]),
  );
  const decide = () => {
    if (!pending) return refuse(StudentErrors.REQUEST_NOT_PENDING.make());
    pending = false;
    return ok({});
  };
  kit.ucs.answer(GetRequestQuestionnaireUcDef, () => ok({ userId: APPLICANT }));
  kit.ucs.answer(ApproveEnrollmentRequestUcDef, decide);
  kit.ucs.answer(DeclineEnrollmentRequestUcDef, decide);
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const cardOf = (screen: Opened) =>
  (screen.view().data as DataOf<typeof MyTasksScreenDef>).card;

/** Сообщения сырых бросков кода экрана: отказ экрана — бросок вклада, не любой. */
const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (
  screen: Opened,
  variant: 'approve' | 'decline' | 'questionnaire',
  extra: { confirmed?: boolean; input?: Record<string, unknown> } = {},
) =>
  screen.act({
    action: `enrollmentRequestTask.${variant}`,
    revision: 1,
    trace,
    ...extra,
  });

describe('заявка в идущий поток в «Моих задачах» — показ', () => {
  test('З-1, З-10. заявка в списке, анкеты нет: «что случилось», сведения без строки анкеты, строка уведомления, два варианта «подпись — что будет», о ком и с какого момента; список, поток, профили и анкета — по одному чтению', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'enrollmentRequestTask',
        key: STREAM_TASK_KINDS.enrollmentRequest,
        texts: {
          title: `📨 ${NAME} просится в поток «${TITLE}»`,
          lines: ['Поток уже идёт — без твоего решения человек ждёт.'],
          facts: [],
          notice: `${NAME} просится в поток «${TITLE}»`,
        },
        variants: [
          {
            action: 'enrollmentRequestTask.approve',
            label: '✅ Принять',
            effect: 'начнёт учиться с первого шага и получит сообщение',
          },
          {
            action: 'enrollmentRequestTask.decline',
            label: '❌ Отклонить',
            effect: 'напишешь причину, человек её получит',
          },
        ],
        given: { refs: REFS },
        take: { who: APPLICANT, since: REQUESTED_AT },
        data: {
          streamId: STREAM,
          studentId: REQUEST,
          name: NAME,
          streamTitle: TITLE,
          questionnaire: false,
          questionnaireLine: '',
        },
      },
    });
    expect(callsOf(kit, 'listEnrollmentRequests')).toEqual([
      { streamId: STREAM },
    ]);
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [APPLICANT] }]);
    expect(callsOf(kit, 'getRequestQuestionnaire')).toEqual([
      { studentId: REQUEST },
    ]);
  });

  test('З-9. анкета есть — строка «📝 Анкета курса заполнена» под сведениями и вариант «📝 Анкета» последним; анкета читается после списка', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetRequestQuestionnaireUcDef, () =>
      ok({ userId: APPLICANT, questionnaire: ANSWERS }),
    );

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: {
        texts: {
          lines: ['Поток уже идёт — без твоего решения человек ждёт.'],
          facts: [LINE],
        },
        variants: [
          { action: 'enrollmentRequestTask.approve' },
          { action: 'enrollmentRequestTask.decline' },
          {
            action: 'enrollmentRequestTask.questionnaire',
            label: '📝 Анкета',
            effect: 'откроются ответы человека по вопросам',
          },
        ],
        data: { questionnaire: true, questionnaireLine: LINE },
      },
    });
    const order = kit.ucs.calls.map((call) => call.uc);
    expect(order.indexOf('getRequestQuestionnaire')).toBeGreaterThan(
      order.indexOf('listEnrollmentRequests'),
    );
  });

  test.each<{ error: DomainError }>([
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'isRequestMentor',
        denyMessage: 'Анкету видит ментор потока',
      }),
    },
    { error: CoreErrors.SERVER_INTERNAL.make() },
  ])(
    'З-11. отказ чтения анкеты $error.code — карточка есть без строки и варианта анкеты, броска нет',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetRequestQuestionnaireUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toMatchObject({
        case: {
          texts: {
            lines: ['Поток уже идёт — без твоего решения человек ждёт.'],
            facts: [],
          },
          data: { questionnaire: false, questionnaireLine: '' },
        },
      });
      const card = cardOf(screen);
      expect(
        card?.kind === 'case'
          ? card.case.variants.map((variant) => variant.action)
          : [],
      ).toEqual([
        'enrollmentRequestTask.approve',
        'enrollmentRequestTask.decline',
      ]);
      expect(faultsOf(kit)).toEqual([]);
    },
  );

  test('З-13. хозяин места — уведомление: анкета не читается, строки и варианта нет', async () => {
    const stub = new ReadStub()
      .answer(
        ListEnrollmentRequestsUcDef,
        ok({
          requests: [
            {
              studentId: REQUEST,
              userId: APPLICANT,
              requestedAt: REQUESTED_AT,
            },
          ],
        }),
      )
      .answer(
        GetStreamUcDef,
        ok(streamOf(1, { status: 'active', title: TITLE })),
      )
      .answer(GetUsersByIdsUcDef, ok([]));

    const loaded = await new EnrollmentRequestTaskPlugCode().load({
      host: 'notification',
      given: { refs: REFS },
      read: stub.read,
    });

    expect(loaded?.data).toMatchObject({
      questionnaire: false,
      questionnaireLine: '',
    });
    expect(stub.calls.map((call) => call.uc)).not.toContain(
      'getRequestQuestionnaire',
    );
  });

  test.each([
    { when: 'профиля нет', answer: ok([]) },
    {
      when: 'отказ чтения профилей',
      answer: refuse(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])(
    'З-4. $when — «Студент» в текстах и данных, показ есть',
    async ({ answer }) => {
      const kit = kitOf();
      kit.ucs.answer(GetUsersByIdsUcDef, answer);

      const screen = await open(kit);

      expect(cardOf(screen)).toMatchObject({
        case: {
          texts: {
            title: `📨 Студент просится в поток «${TITLE}»`,
            notice: `Студент просится в поток «${TITLE}»`,
          },
          data: { name: 'Студент' },
        },
      });
    },
  );

  test('З-5. заявки нет в списке (решена) — дела нет: карточки нет, экран открыт', async () => {
    const kit = kitOf();
    kit.ucs.answer(ListEnrollmentRequestsUcDef, ok({ requests: [] }));

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(cardOf(screen)).toBeUndefined();
    expect(callsOf(kit, 'getRequestQuestionnaire')).toEqual([]);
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
    'З-5. отказ чтения списка $error.code — дела нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(ListEnrollmentRequestsUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
      expect(callsOf(kit, 'getRequestQuestionnaire')).toEqual([]);
    },
  );

  test('З-6. refs не по схеме вида — дела нет, ничего не читают', async () => {
    const kit = kitOf({ studentId: 'не-uuid' });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test.each([
    {
      when: 'прочий отказ чтения списка',
      uc: ListEnrollmentRequestsUcDef,
      fault: 'enrollmentRequestTask: отказ чтения заявок SERVER_INTERNAL',
    },
    {
      when: 'отказ чтения потока',
      uc: GetStreamUcDef,
      fault: 'enrollmentRequestTask: отказ чтения потока SERVER_INTERNAL',
    },
  ])(
    'З-7. $when — дефект: экран задач отказывает целиком',
    async ({ uc, fault }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(CoreErrors.SERVER_INTERNAL.make()));

      const screen = await open(kit);

      expect(screen.view().status).toBe('refused');
      expect(faultsOf(kit)).toEqual([fault]);
    },
  );
});

describe('заявка в идущий поток в «Моих задачах» — решения', () => {
  test('З-2. «Принять» — сначала подтверждение (то же, что у экрана заявки), UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'approve');

    const { confirm } = EnrollmentRequestScreenDef.actions.approve;
    expect(confirm).toBeDefined();
    expect<unknown>(asked).toEqual({ kind: 'confirm', ...confirm });
    expect(callsOf(kit, 'approveEnrollmentRequest')).toEqual([]);
  });

  test('З-2. «Принять» → «Да» — approveEnrollmentRequest с потоком и заявкой, заметка с именем; дело ушло с экрана', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'approve', { confirmed: true });

    expect(callsOf(kit, 'approveEnrollmentRequest')).toEqual([
      { streamId: STREAM, studentId: REQUEST },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `✅ Заявка принята: ${NAME} начинает учиться.`,
    });
    expect(cardOf(screen)).toBeUndefined();
  });

  test('З-12. «📝 Анкета» — переход на ответы этой заявки, UC не вызван', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetRequestQuestionnaireUcDef, () =>
      ok({ userId: APPLICANT, questionnaire: ANSWERS }),
    );
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await act(screen, 'questionnaire');

    expect(outcome).toEqual(
      movedTo('requestQuestionnaire', { studentId: REQUEST }),
    );
    expect(kit.ucs.calls).toHaveLength(before);
  });

  test('З-3. «Отклонить» без ввода — UC не вызван, исход — запрос поля причины', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'decline');

    expect(asked).toMatchObject({ kind: 'rejected' });
    expect(callsOf(kit, 'declineEnrollmentRequest')).toEqual([]);
  });

  test('З-3. «Отклонить» с причиной — declineEnrollmentRequest с потоком, заявкой и причиной, заметка с именем', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'decline', {
      input: { reason: 'Нет мест в группе' },
    });

    expect(callsOf(kit, 'declineEnrollmentRequest')).toEqual([
      { streamId: STREAM, studentId: REQUEST, reason: 'Нет мест в группе' },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `❌ Заявка отклонена: ${NAME} получит причину.`,
    });
  });

  test('З-4. профиля нет — заметка итога «Студент»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, ok([]));
    const screen = await open(kit);

    const outcome = await act(screen, 'approve', { confirmed: true });

    expect(outcome).toMatchObject({
      note: '✅ Заявка принята: Студент начинает учиться.',
    });
  });

  const DECIDED = 'ℹ️ Это дело уже решено.';
  const NOT_FOUND = 'ℹ️ Решать уже не нужно: заявка не найдена.';
  const BOTH = [
    { error: StudentErrors.REQUEST_NOT_PENDING.make(), note: DECIDED },
    { error: StudentErrors.NOT_FOUND.make(), note: NOT_FOUND },
    {
      error: StreamErrors.NOT_FOUND.make({ streamId: STREAM }),
      note: NOT_FOUND,
    },
  ];
  const APPROVE_ONLY = [
    {
      error: StudentErrors.ENROLLMENT_CLOSED.make(),
      note: 'ℹ️ Принять нельзя: поток уже завершён. Заявку можно отклонить.',
    },
    {
      error: StudentErrors.NO_STEPS.make(),
      note: 'ℹ️ Принять нельзя: в программе потока нет шагов. Заявку можно отклонить.',
    },
  ];
  const APPROVE = {
    variant: 'approve',
    uc: ApproveEnrollmentRequestUcDef,
    extra: { confirmed: true },
  } as const;
  const DECLINE = {
    variant: 'decline',
    uc: DeclineEnrollmentRequestUcDef,
    extra: { input: { reason: 'Нет мест' } },
  } as const;

  test.each([
    ...BOTH.flatMap((refusal) => [
      { ...refusal, ...APPROVE },
      { ...refusal, ...DECLINE },
    ]),
    ...APPROVE_ONLY.map((refusal) => ({ ...refusal, ...APPROVE })),
  ])(
    'З-8. отказ $error.code у варианта $variant — своя заметка, экран на месте',
    async ({ error, note, variant, uc, extra }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(error));
      const screen = await open(kit);

      const outcome = await act(screen, variant, extra);

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note });
    },
  );
});
