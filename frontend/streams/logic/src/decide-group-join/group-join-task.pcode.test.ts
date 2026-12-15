import { describe, expect, test } from 'bun:test';
import {
  ApproveJoinRequestUcDef,
  DeclineJoinRequestUcDef,
  GetGroupJoinRequestUcDef,
  GroupParticipantErrors,
  STREAM_TASK_KINDS,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { TaskCaseHost } from '@o-scl/fe-app/testing';
import {
  LearningUiModuleDef,
  MentoringUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { streamsCodes } from '../streams-codes';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import { refuse, subjectContext } from '../streams-world.test-kit';

// Заявка в группу студентов в «Моих задачах» (вклад потоков в место «вид
// дела»): показ — заявка, которая ждёт (`getGroupJoinRequest`), и имя
// подавшего одним `getUsersByIds`; «о ком» и «с какого момента» — `take`.
// Дела нет — заявка не ждёт, её нет или она не этому организатору, `refs` не
// по схеме; прочий отказ чтения — дефект, экран задач отказывает целиком.
// Решения — UC потоков (право и статус — домен потоков), заметки — итог с
// именем и «уже решено» по коду. Хозяин места — подставной (`TaskCaseHost`):
// «о ком», «Ждёт» и листание держит тест кода экрана задач.

const ORGANIZER = '00000000-0000-4000-8000-0000000a0006';
const PARTICIPANT = '00000000-0000-4000-8000-0000000f0001';
const APPLICANT = '00000000-0000-4000-8000-0000000a0101';
const NAME = 'Алия Студентова';
/** Подача заявки: 08.12.2026 09:35 UTC. */
const REQUESTED_AT = Date.UTC(2026, 11, 8, 9, 35);
const REFS = { participantId: PARTICIPANT, userId: APPLICANT } as const;

const trace = requestTrace('r-act');

type Status = 'pending' | 'approved' | 'declined';

/**
 * Заявка мира: статус меняют решения (как домен — решённую второй раз не
 * решить); профиль подавшего — `profile`; задача — вид заявки с `refs`.
 */
const kitOf = ({
  status = 'pending' as Status,
  profile = true,
  refs = REFS as Readonly<Record<string, string>>,
} = {}) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.groupJoinRequest, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  let current = status;
  kit.ucs.answer(GetGroupJoinRequestUcDef, () =>
    ok({ userId: APPLICANT, status: current, requestedAt: REQUESTED_AT }),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    ok(
      profile
        ? [
            {
              uuid: APPLICANT,
              name: NAME,
              telegramId: 4_000_000_101,
              roles: ['GUEST'],
              createdAt: REQUESTED_AT,
              updatedAt: REQUESTED_AT,
              version: 1,
            },
          ]
        : [],
    ),
  );
  const decide = (to: Status) => () => {
    if (current !== 'pending') {
      return refuse(GroupParticipantErrors.REQUEST_NOT_PENDING.make());
    }
    current = to;
    return ok({});
  };
  kit.ucs.answer(ApproveJoinRequestUcDef, decide('approved'));
  kit.ucs.answer(DeclineJoinRequestUcDef, decide('declined'));
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(ORGANIZER)),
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
  variant: 'approve' | 'decline',
  input?: Record<string, unknown>,
) =>
  screen.act({
    action: `groupJoinTask.${variant}`,
    revision: 1,
    trace,
    ...(input === undefined ? {} : { input }),
  });

describe('заявка в группу в «Моих задачах» — показ', () => {
  test('заявка ждёт: «что случилось», сведения, строка уведомления (Ф-1), варианты «подпись — что будет», о ком и с какого момента; заявка и профили — по одному чтению', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'groupJoinTask',
        key: STREAM_TASK_KINDS.groupJoinRequest,
        texts: {
          title: '🙋 Заявка в группу студентов',
          lines: [
            'Просится в группу студентов школы, но не учится в потоке и не работает в школе.',
          ],
          notice: `${NAME} просится в группу студентов`,
        },
        variants: [
          {
            action: 'groupJoinTask.approve',
            label: '✅ Принять заявку',
            effect: 'войдёт в группу студентов и получит сообщение',
          },
          {
            action: 'groupJoinTask.decline',
            label: '❌ Отклонить заявку',
            effect: 'в группу не войдёт, получит сообщение с причиной',
          },
        ],
        given: { refs: REFS },
        take: { who: APPLICANT, since: REQUESTED_AT },
        data: { participantId: PARTICIPANT, name: NAME },
      },
    });
    expect(callsOf(kit, 'getGroupJoinRequest')).toEqual([
      { participantId: PARTICIPANT },
    ]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [APPLICANT] }]);
  });

  test.each(['approved', 'declined'] as const)(
    'заявка %s — дела нет: карточки нет, экран открыт',
    async (status) => {
      const screen = await open(kitOf({ status }));

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
    },
  );

  test.each<{ error: DomainError }>([
    {
      error: GroupParticipantErrors.NOT_FOUND.make({
        participantId: PARTICIPANT,
      }),
    },
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'canDecide',
        denyMessage: 'Решают организаторы школы',
      }),
    },
    { error: CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }) },
  ])(
    'отказ чтения заявки $error.code — дела нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetGroupJoinRequestUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
    },
  );

  test('прочий отказ чтения заявки — дефект: экран задач отказывает целиком', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetGroupJoinRequestUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(faultsOf(kit)).toEqual([
      'groupJoinTask: отказ чтения заявки SERVER_INTERNAL',
    ]);
  });

  test('refs не по схеме вида — дела нет, заявку не читают', async () => {
    const kit = kitOf({ refs: { participantId: 'не-uuid' } });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
    expect(callsOf(kit, 'getGroupJoinRequest')).toEqual([]);
  });

  test.each([
    { when: 'профиля нет', answer: ok([]) },
    {
      when: 'отказ чтения профилей',
      answer: refuse(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])(
    '$when — показ есть, в данных и строке уведомления «без имени»',
    async ({ answer }) => {
      const kit = kitOf();
      kit.ucs.answer(GetUsersByIdsUcDef, answer);

      const screen = await open(kit);

      expect(cardOf(screen)).toMatchObject({
        case: {
          texts: { notice: 'без имени просится в группу студентов' },
          data: { participantId: PARTICIPANT, name: 'без имени' },
        },
      });
    },
  );
});

describe('заявка в группу в «Моих задачах» — решения', () => {
  test('«Принять» — approveJoinRequest с участником, заметка с именем; дело ушло с экрана', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'approve');

    expect(callsOf(kit, 'approveJoinRequest')).toEqual([
      { participantId: PARTICIPANT },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `✅ Заявка принята: ${NAME} в группе студентов.`,
    });
    expect(cardOf(screen)).toBeUndefined();
  });

  test('«Отклонить» без ввода — UC не вызван, исход — запрос поля', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'decline');

    expect(asked).toMatchObject({ kind: 'rejected' });
    expect(callsOf(kit, 'declineJoinRequest')).toEqual([]);
  });

  test('«Отклонить» со словом — declineJoinRequest с участником и note, заметка с именем', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'decline', { note: 'Набор в январе' });

    expect(callsOf(kit, 'declineJoinRequest')).toEqual([
      { participantId: PARTICIPANT, note: 'Набор в январе' },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: `❌ Заявка отклонена: ${NAME}.`,
    });
  });

  test('«Отклонить» без слова (пропуск шага) — declineJoinRequest без note', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    await act(screen, 'decline', {});

    expect(callsOf(kit, 'declineJoinRequest')).toEqual([
      { participantId: PARTICIPANT },
    ]);
  });

  test('профиля нет — заметка итога «без имени»', async () => {
    const screen = await open(kitOf({ profile: false }));

    const outcome = await act(screen, 'approve');

    expect(outcome).toMatchObject({
      note: '✅ Заявка принята: без имени в группе студентов.',
    });
  });

  const REFUSALS = [
    [
      GroupParticipantErrors.REQUEST_NOT_PENDING.make(),
      'ℹ️ Это дело уже решено.',
    ],
    [
      GroupParticipantErrors.NOT_FOUND.make({ participantId: PARTICIPANT }),
      'ℹ️ Решать уже не нужно: заявка не найдена.',
    ],
  ] as const;
  const DECISIONS = [
    ['approve', ApproveJoinRequestUcDef, undefined],
    ['decline', DeclineJoinRequestUcDef, {}],
  ] as const;

  test.each(
    REFUSALS.flatMap(([error, note]) =>
      DECISIONS.map(([variant, uc, input]) => ({
        error,
        note,
        variant,
        uc,
        input,
      })),
    ),
  )(
    'отказ $error.code у варианта $variant — заметка «уже решено», экран на месте',
    async ({ error, note, variant, uc, input }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(error));
      const screen = await open(kit);

      const outcome = await act(screen, variant, input);

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note });
    },
  );
});
