import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  type StreamWithRights,
} from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
  type UserPublicView,
} from '@o-scl/domain/user/contract';
import type { WishState } from '@o-scl/domain/wish/testing';
import { StreamInviteScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR_ID,
  NICKS,
  START,
  STREAM_ID,
  STREAM_TITLE,
  serveNicks,
  streamOf,
  userOf,
} from '../courses-invites.test-kit';
import { COMMUNITY_URL, CoursesTestSet } from '../courses-test-set.test-kit';
import {
  COURSE_ID,
  COURSE_TITLE,
  courseTarget,
  MODULE_ID,
  MODULE_TITLE,
  moduleTarget,
  OTHER_USER,
  refuse,
  serveCourse,
  serveModule,
  serveWishes,
  subjectContext,
  USER,
  wishState,
} from '../courses-wishes.test-kit';

// Код экрана приглашения: данные читаются при открытии (поток, цель, ментор,
// желания субъекта), «Записаться» — переход на экран записи беседы со счётчиком
// попыток 0, «Отменить желание» — переход на экран желания своей цели, виден
// при активном желании. Транзит
// рантайма (`moved`, вид отказа) проверен модулем один раз; здесь — ветки кода.

const trace = requestTrace('r-act');

type Options = {
  readonly stream?: Partial<StreamWithRights>;
  /** Профили по `getUsersByIds`; по умолчанию — ментор. */
  readonly users?: readonly UserPublicView[];
  /** Ники по `getTelegramNicks`; по умолчанию — у ментора есть. */
  readonly nicks?: Readonly<Record<string, string>>;
  readonly wishes?: WishState[];
};

/** Поток, цель, профили, ники и желания отвечают; отдельные ответы тест заменяет через `kit.ucs`. */
const kitOf = ({
  stream,
  users = [userOf()],
  nicks = NICKS,
  wishes = [],
}: Options = {}) => {
  const kit = new RuntimeKit(CoursesTestSet.codes());
  kit.ucs.answer(GetStreamUcDef, ok(streamOf(stream)));
  kit.ucs.answer(GetUsersByIdsUcDef, ok([...users]));
  serveNicks(kit, nicks);
  serveCourse(kit);
  serveModule(kit);
  serveWishes(kit, wishes);
  return kit;
};

const courseAddress = StreamInviteScreenDef.at({
  streamId: STREAM_ID,
  kind: 'course',
  targetId: COURSE_ID,
});

const moduleAddress = StreamInviteScreenDef.at({
  streamId: STREAM_ID,
  kind: 'module',
  targetId: MODULE_ID,
});

const open = (kit: RuntimeKit, address = courseAddress, subject = USER) =>
  kit.runtime.open(address, RuntimeKit.options(subjectContext(subject)));

type Opened = Awaited<ReturnType<typeof open>>;

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Ментор так, как его ждёт экран: профиль и ник из Telegram. */
const MENTOR_PERSON = {
  uuid: MENTOR_ID,
  name: 'Алия Нурланова',
  nick: 'aliya_mentor',
};

const course = (extra: Partial<WishState> = {}) =>
  wishState('expressed', courseTarget(), extra);

describe('приглашение — данные', () => {
  test('курс: цель, поток, старт, ключ, набор и ментор (поля показа и адрес сообщества); модуль не читается', async () => {
    const kit = kitOf({ wishes: [course()] });

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      kind: 'course',
      title: COURSE_TITLE,
      stream: STREAM_TITLE,
      start: START,
      requiresEnrollmentKey: true,
      isEnrolling: true,
      acceptsEntry: true,
      mentor: {
        person: MENTOR_PERSON,
        communityUrl: COMMUNITY_URL,
      },
      canCancel: true,
    });
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM_ID },
    ]);
    expect(callsOf(kit, 'getCourse').map((call) => call.input)).toEqual([
      { courseId: COURSE_ID },
    ]);
    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [MENTOR_ID] },
    ]);
    expect(callsOf(kit, 'getTelegramNicks').map((call) => call.input)).toEqual([
      { userIds: [MENTOR_ID] },
    ]);
    expect(callsOf(kit, 'getModule')).toEqual([]);
  });

  test('модуль: название модуля, ключа нет; курс не читается', async () => {
    const kit = kitOf({ stream: { requiresEnrollmentKey: false } });

    const screen = await open(kit, moduleAddress);

    expect(screen.view().data).toStrictEqual({
      kind: 'module',
      title: MODULE_TITLE,
      stream: STREAM_TITLE,
      start: START,
      requiresEnrollmentKey: false,
      isEnrolling: true,
      acceptsEntry: true,
      mentor: {
        person: MENTOR_PERSON,
        communityUrl: COMMUNITY_URL,
      },
      canCancel: false,
    });
    expect(callsOf(kit, 'getModule').map((call) => call.input)).toEqual([
      { moduleId: MODULE_ID },
    ]);
    expect(callsOf(kit, 'getCourse')).toEqual([]);
  });

  test('профиля ментора нет (пустой ответ) — данные без `mentor`, экран открыт', async () => {
    const screen = await open(kitOf({ users: [] }));

    expect(screen.view().status).toBe('ready');
    expect('mentor' in (screen.view().data as object)).toBe(false);
  });

  test('отказ чтения профиля ментора — данные без `mentor`, экран открыт', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect('mentor' in (screen.view().data as object)).toBe(false);
  });
});

describe('приглашение — ник ментора из Telegram', () => {
  test('отказ getTelegramNicks — ментор без ника: экран открыт, кнопка группы видна', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetTelegramNicksUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toHaveProperty('mentor.person.name');
    expect(screen.view().data).not.toHaveProperty('mentor.person.nick');
    expect(actionOf(screen, 'community')).toBeDefined();
    expect(kit.faults).toEqual([]);
  });
});

describe('приглашение — «Группа сообщества»', () => {
  const communityShown = async (options: Options) =>
    (await open(kitOf(options)))
      .view()
      .actions.some((action) => action.name === 'community');

  test.each([
    ['ника нет', {}, true],
    ['ник недопустимого вида', { [MENTOR_ID]: 'aliya mentor' }, true],
    ['ник допустимого вида', NICKS, false],
  ] as const)('%s: кнопка доступна=%p', async (_title, nicks, shown) => {
    expect(await communityShown({ nicks })).toBe(shown);
  });

  test('профиля ментора нет — кнопки нет', async () => {
    expect(await communityShown({ users: [] })).toBe(false);
  });
});

describe('приглашение — «Записаться»', () => {
  test('набор идёт — доступно; нажатие — переход на экран записи с одним потоком в адресе', async () => {
    const screen = await open(kitOf());

    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
    const outcome = await screen.act({ action: 'enroll', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: {
        screen: expect.stringMatching(/\/streamEnroll$/),
        params: { streamId: STREAM_ID },
      },
    });
  });

  test('поток идёт (isEnrolling false, acceptsEntry true) — «Записаться» доступна: решает вход, а не набор', async () => {
    const screen = await open(
      kitOf({ stream: { status: 'active', isEnrolling: false } }),
    );

    expect(screen.view().data).toMatchObject({
      isEnrolling: false,
      acceptsEntry: true,
    });
    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('вход закрыт (acceptsEntry false) — отключено с причиной', async () => {
    const screen = await open(
      kitOf({
        stream: {
          status: 'completed',
          isEnrolling: false,
          acceptsEntry: false,
        },
      }),
    );

    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'disabled',
      text: 'Набор на поток закрыт',
    });
  });
});

describe('приглашение — «Отменить желание»', () => {
  test('желание на курс — доступно, переход на экран желания курса', async () => {
    const screen = await open(kitOf({ wishes: [course()] }));

    expect(actionOf(screen, 'cancelWish')?.availability).toEqual({
      kind: 'available',
    });
    const outcome = await screen.act({
      action: 'cancelWish',
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'moved',
      address: {
        screen: expect.stringMatching(/\/courseWish$/),
        params: { courseId: COURSE_ID },
      },
    });
  });

  test('желание на модуль — переход на экран желания модуля', async () => {
    const screen = await open(
      kitOf({ wishes: [wishState('expressed', moduleTarget())] }),
      moduleAddress,
    );

    const outcome = await screen.act({
      action: 'cancelWish',
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'moved',
      address: {
        screen: expect.stringMatching(/\/moduleWish$/),
        params: { moduleId: MODULE_ID },
      },
    });
  });

  test('активного желания у субъекта нет (своё отменено, активное — чужое) — действие скрыто', async () => {
    const screen = await open(
      kitOf({
        wishes: [
          course({ status: 'cancelled' }),
          course({ userId: OTHER_USER }),
        ],
      }),
    );

    expect(actionOf(screen, 'cancelWish')).toBeUndefined();
    expect(screen.view().data).toMatchObject({ canCancel: false });
  });
});

describe('приглашение — двери без параметров', () => {
  test.each([['mainMenu', { kind: 'exited', exit: 'mainMenu' }]] as const)(
    'дверь «%s» → выход',
    async (action, expected) => {
      const screen = await open(kitOf());

      expect(await screen.act({ action, revision: 1, trace })).toEqual(
        expected,
      );
    },
  );
});
