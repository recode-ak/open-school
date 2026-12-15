import { describe, expect, test } from 'bun:test';
import {
  ExcludeOutsiderUcDef,
  GetGroupOutsiderUcDef,
  type GroupOutsiderStatus,
  GroupParticipantErrors,
  KeepOutsiderUcDef,
  STREAM_TASK_KINDS,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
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

// Участник без основания в «Моих задачах» (вклад потоков в место «вид дела»):
// показ — участник в списке (`getGroupOutsider`) и имя одним
// `getUsersByIds`; «о ком» и «с какого момента» (вход в группу) — `take`.
// Дела нет — участник не в списке, его нет или он не этому организатору,
// `refs` не по схеме; прочий отказ чтения — дефект. «Исключить» — шаг
// необязательного слова, «Оставить» — подтверждение; заметки — итог с именем
// и «решать уже не нужно» по коду отказа (те же тексты, что у экрана
// «Участники без основания»). Хозяин места — подставной (`TaskCaseHost`).

const ORGANIZER = '00000000-0000-4000-8000-0000000a0006';
const PARTICIPANT = '00000000-0000-4000-8000-0000000f0004';
const OUTSIDER = '00000000-0000-4000-8000-0000000a0104';
const NAME = 'Аскар Жумабаев';
/** Вход в группу: 02.12.2026 09:35 UTC. */
const JOINED_AT = Date.UTC(2026, 11, 2, 9, 35);
const REFS = { participantId: PARTICIPANT, userId: OUTSIDER } as const;

const trace = requestTrace('r-act');

/**
 * Участник мира: статус меняют решения (как домен — решить можно только того,
 * кто в списке); профиль участника есть (нет — тест подменяет ответ
 * `getUsersByIds`); задача — вид участника с `refs`.
 */
const kitOf = ({
  status = 'listed' as GroupOutsiderStatus,
  refs = REFS as Readonly<Record<string, string>>,
} = {}) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.groupOutsider, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  let current = status;
  kit.ucs.answer(GetGroupOutsiderUcDef, () =>
    ok(
      current === 'gone'
        ? { userId: OUTSIDER, status: current }
        : { userId: OUTSIDER, status: current, since: JOINED_AT },
    ),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    ok([
      {
        uuid: OUTSIDER,
        name: NAME,
        telegramId: 4_000_000_104,
        roles: ['GUEST'],
        createdAt: JOINED_AT,
        updatedAt: JOINED_AT,
        version: 1,
      },
    ]),
  );
  const decide = (to: GroupOutsiderStatus) => () => {
    if (current !== 'listed') {
      return refuse(GroupParticipantErrors.NOT_OUTSIDER.make());
    }
    current = to;
    return ok({});
  };
  kit.ucs.answer(ExcludeOutsiderUcDef, decide('excluded'));
  kit.ucs.answer(KeepOutsiderUcDef, decide('kept'));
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
  variant: 'exclude' | 'keep' | 'list',
  extra: { confirmed?: boolean; input?: Record<string, unknown> } = {},
) =>
  screen.act({
    action: `groupOutsiderTask.${variant}`,
    revision: 1,
    trace,
    ...extra,
  });

const excludedNote = (name: string) =>
  `🚪 Участник исключён из группы студентов: ${name}.`;
const keptNote = (name: string) =>
  `✅ Участник оставлен в группе студентов: ${name}.`;

describe('участник без основания в «Моих задачах» — показ', () => {
  test('участник в списке: «что случилось», сведения, строка уведомления (Ф-2), варианты «подпись — что будет» и «Весь список», о ком и с момента входа; участник и профили — по одному чтению', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(cardOf(screen)).toEqual({
      kind: 'case',
      case: {
        plug: 'groupOutsiderTask',
        key: STREAM_TASK_KINDS.groupOutsider,
        texts: {
          title: '🚪 Участник без основания',
          lines: [
            'Вошёл в группу студентов школы, но не учится в потоке и не работает в школе.',
          ],
          notice: `в группе студентов участник без основания: ${NAME}`,
        },
        variants: [
          {
            action: 'groupOutsiderTask.exclude',
            label: '🚪 Исключить',
            effect: 'бот выведет из группы и напишет почему и как вернуться',
          },
          {
            action: 'groupOutsiderTask.keep',
            label: '✅ Оставить',
            effect: 'больше не спрошу',
          },
          {
            action: 'groupOutsiderTask.list',
            label: '📋 Весь список',
            effect: 'откроется список всех, кто в группе без основания',
          },
        ],
        given: { refs: REFS },
        take: { who: OUTSIDER, since: JOINED_AT },
        data: { participantId: PARTICIPANT, name: NAME },
      },
    });
    expect(callsOf(kit, 'getGroupOutsider')).toEqual([
      { participantId: PARTICIPANT },
    ]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [OUTSIDER] }]);
  });

  test.each(['excluded', 'kept', 'gone'] as const)(
    'участник %s — дела нет: карточки нет, экран открыт',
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
    'отказ чтения участника $error.code — дела нет: карточки нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetGroupOutsiderUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(cardOf(screen)).toBeUndefined();
    },
  );

  test('прочий отказ чтения участника — дефект: экран задач отказывает целиком', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetGroupOutsiderUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(faultsOf(kit)).toEqual([
      'groupOutsiderTask: отказ чтения участника SERVER_INTERNAL',
    ]);
  });

  test('refs не по схеме вида — дела нет, участника не читают', async () => {
    const kit = kitOf({ refs: { userId: OUTSIDER } });

    const screen = await open(kit);

    expect(cardOf(screen)).toBeUndefined();
    expect(callsOf(kit, 'getGroupOutsider')).toEqual([]);
  });

  test.each([
    { when: 'профиля нет', answer: ok([]) },
    {
      when: 'отказ чтения профилей',
      answer: refuse(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])('$when — показ есть, в данных «без имени»', async ({ answer }) => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, answer);

    const screen = await open(kit);

    expect(cardOf(screen)).toMatchObject({
      case: { data: { participantId: PARTICIPANT, name: 'без имени' } },
    });
  });
});

describe('участник без основания в «Моих задачах» — весь список', () => {
  test('Ф-3. «📋 Весь список» — экран «Участники без основания», решений нет', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'list');

    expect(outcome).toEqual(movedTo('groupOutsiders', {}));
    expect(callsOf(kit, 'excludeOutsider')).toEqual([]);
    expect(callsOf(kit, 'keepOutsider')).toEqual([]);
  });
});

describe('участник без основания в «Моих задачах» — решения', () => {
  test('«Оставить» — сначала подтверждение; «Да» — keepOutsider с участником, заметка с именем; дело ушло', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'keep');
    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'keepOutsider')).toEqual([]);

    const outcome = await act(screen, 'keep', { confirmed: true });

    expect(callsOf(kit, 'keepOutsider')).toEqual([
      { participantId: PARTICIPANT },
    ]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: keptNote(NAME),
    });
    expect(cardOf(screen)).toBeUndefined();
  });

  test('«Исключить» без ввода — UC не вызван, исход — запрос поля', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'exclude');

    expect(asked).toMatchObject({ kind: 'rejected' });
    expect(callsOf(kit, 'excludeOutsider')).toEqual([]);
  });

  test.each<{ when: string; input: { note?: string } }>([
    { when: 'со словом', input: { note: 'Поток закончился' } },
    { when: 'без слова', input: {} },
  ])(
    '«Исключить» $when — excludeOutsider с участником и словом как есть, заметка с именем',
    async ({ input }) => {
      const kit = kitOf();
      const screen = await open(kit);

      const outcome = await act(screen, 'exclude', { input });

      expect(callsOf(kit, 'excludeOutsider')).toEqual([
        { participantId: PARTICIPANT, ...input },
      ]);
      expect(outcome).toEqual({
        kind: 'stayed',
        revision: 2,
        note: excludedNote(NAME),
      });
    },
  );

  const REFUSALS = [
    [
      GroupParticipantErrors.NOT_OUTSIDER.make(),
      `ℹ️ Решать уже не нужно: ${NAME} — решение уже принято, человек вышел из группы или теперь учится.`,
    ],
    [
      GroupParticipantErrors.HAS_BASIS.make(),
      `ℹ️ Решать уже не нужно: ${NAME} теперь учится или работает в школе.`,
    ],
    [
      GroupParticipantErrors.NOT_FOUND.make({ participantId: PARTICIPANT }),
      `ℹ️ Решать уже не нужно: ${NAME} — участник группы не найден.`,
    ],
  ] as const;
  const DECISIONS = [
    ['exclude', ExcludeOutsiderUcDef, { input: {} }],
    ['keep', KeepOutsiderUcDef, { confirmed: true }],
  ] as const;

  test.each(
    REFUSALS.flatMap(([error, note]) =>
      DECISIONS.map(([variant, uc, extra]) => ({
        error,
        note,
        variant,
        uc,
        extra,
      })),
    ),
  )(
    'отказ $error.code у варианта $variant — своя заметка «решать уже не нужно», экран на месте',
    async ({ error, note, variant, uc, extra }) => {
      const kit = kitOf();
      kit.ucs.answer(uc, refuse(error));
      const screen = await open(kit);

      const outcome = await act(screen, variant, extra);

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note });
    },
  );
});
