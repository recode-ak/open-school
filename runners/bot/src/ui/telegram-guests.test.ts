import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';
import { join } from 'node:path';
import {
  MemberModuleDef,
  SetDirectChannelUcDef,
} from '@o-scl/domain/member/contract';
import { expectOk, MemoryLogger, testTrace } from 'dmg-core/testing';
import { TelegramMessenger } from 'dmg-ui/tg-bot';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { privateBotStatus } from '../../tests/helpers/private-bot-status';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../../tests/worlds';
import { TelegramGuests } from './telegram-guests';
import type { TelegramGuestsSpec } from './telegram-guests.types';

// Личное обращение человека к боту: регистрация незнакомого (от
// системы, сырое имя и ник из Telegram) и следом его личка, сверка ника и
// признака личного канала знакомого,
// `my_chat_member` личного чата. Групп класс не знает. Правила имени, ника и
// признака — в домене (в тестах пакета `open-users`,
// `member.ar.test.ts`): здесь только проводка.

type Dispatch = TelegramGuestsSpec['api']['dispatch'];
type Callers = TelegramGuestsSpec['callers'];

const BOT = 7_350_007_777;
const CHANNEL = 'dmg-ui-dialog';
const UNKNOWN_PERSON =
  'Сейчас не могу тебя узнать: часть школы не отвечает. Попробуй через пару минут.';
const NEWCOMER = 424_242;
const KNOWN = 1001;
const NICKED = 1050;
const ADDER = 535_353;
const STUDENT_GROUP = -1_001_111_111_111;
const COMMUNITY_GROUP = -1_002_222_222_222;

/** Мир с человеком, у которого в записи уже есть ник. */
const GUEST_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-telegram-guests',
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    {
      key: 'nicked',
      name: 'Ника',
      telegramId: NICKED,
      registeredAt: 'T-10d',
      nick: 'old_nick',
    },
  ],
};

/** Сырое сообщение с произвольным отправителем и чатом. */
const rawMessage = (
  from: Record<string, unknown>,
  chat: Record<string, unknown>,
) => ({
  update_id: 1,
  message: { message_id: 1, date: 1_700_000_000, chat, from, text: 'привет' },
});

describe('TelegramGuests', () => {
  let app: TestApp;
  let logger: MemoryLogger;
  let updates: TestUpdates;
  let api: MemoryBotApi;
  let refusals: Map<string, { code: string; kind: string }>;
  let dispatch: ReturnType<typeof mock<Dispatch>>;
  let subjectOf: ReturnType<typeof mock<Callers['subjectOf']>>;

  const guests = () =>
    new TelegramGuests({
      api: { dispatch },
      callers: { subjectOf },
      channel: CHANNEL,
      logger,
      bot: BOT,
      messenger: new TelegramMessenger({ api, logger }),
    });

  const LOOKUP = 'getUserByTelegramId';

  const called = () => dispatch.mock.calls.map(([, command]) => command.uc);

  /** Команды, которые дошли до модулей, по порядку. */
  const ucs = () => called().filter((uc) => uc !== LOOKUP);

  /** Сколько раз человека искали по номеру. */
  const lookups = () => called().filter((uc) => uc === LOOKUP).length;

  /** uuid человека, от имени которого первый раз вызван UC `uc`: им самим или системой за него. */
  const callerUuid = (uc: string) =>
    dispatch.mock.calls.find(([, command]) => command.uc === uc)?.[2].subject()
      ?.uuid;

  const found = (telegramId: number) => app.accountOf(telegramId);

  /** Сколько записей с этим номером в файле людей. */
  const recordsOf = async (telegramId: number) => {
    const file = Bun.file(join(app.fixtures.dbDir, 'users', 'users.json'));
    const rows: { telegramId: number }[] = await file.json();
    return rows.filter((row) => row.telegramId === telegramId).length;
  };

  /** Личный текст; поля `from` дополняют тестовый апдейт (ник, имя). */
  const textFrom = (user: number, extra: Record<string, unknown> = {}) => {
    const update = updates.text(user, 'привет');
    return {
      ...update,
      message: {
        ...update.message,
        from: { ...update.message.from, ...extra },
      },
    };
  };

  /** Человек заблокировал бота раньше: подготовка тестом UC от самого человека. */
  const blockedBefore = async (telegramId: number) => {
    const actor = await app.userByTelegramId(telegramId);
    expectOk(
      await app.apiApp.dispatch(
        MemberModuleDef,
        SetDirectChannelUcDef.command({ directChannel: 'blocked' }),
        actor,
        testTrace(),
      ),
    );
  };

  beforeEach(async () => {
    app = await createTestApp('telegram-guests', GUEST_WORLD);
    logger = new MemoryLogger();
    updates = new TestUpdates();
    api = new MemoryBotApi();
    refusals = new Map();
    dispatch = mock<Dispatch>(async (module, command, caller, trace) => {
      const refusal = refusals.get(command.uc);
      if (refusal !== undefined) {
        return {
          ok: false,
          error: { ...refusal, label: refusal.code },
        } as never;
      }
      return app.apiApp.dispatch(module, command, caller, trace);
    });
    subjectOf = mock<Callers['subjectOf']>((user, trace) =>
      app.callers.subjectOf(user, trace),
    );
  });

  afterEach(async () => {
    await app.cleanup();
  });

  describe('регистрация незнакомого', () => {
    test('текст в личном чате — зарегистрирован с именем из Telegram, следом личка от него самого; поиск по номеру один', async () => {
      expect(await guests().register(updates.text(NEWCOMER, 'привет'))).toBe(
        true,
      );

      const newcomer = await found(NEWCOMER);
      expect(newcomer?.name).toBe('Тест');
      expect(newcomer?.directChannel).toBe('open');
      expect(ucs()).toEqual(['registerByTelegram', 'setDirectChannel']);
      expect(callerUuid('setDirectChannel')).toBe(newcomer?.uuid);
      expect(lookups()).toBe(1);
    });

    test('личка отклонена — человек зарегистрирован, warn с кодом без данных; следующее сообщение её допишет', async () => {
      refusals.set('setDirectChannel', {
        code: 'VERSION_CONFLICT',
        kind: 'conflict',
      });
      const register = guests();

      await register.register(updates.text(NEWCOMER, 'привет'));

      expect((await found(NEWCOMER))?.name).toBe('Тест');
      expect((await found(NEWCOMER))?.directChannel).toBeUndefined();
      const warns = logger.records.filter((r) => r.level === 'warn');
      expect(warns).toHaveLength(1);
      expect(JSON.stringify(warns)).toContain('setDirectChannel');
      expect(JSON.stringify(warns)).toContain('VERSION_CONFLICT');
      expect(JSON.stringify(logger.records)).not.toContain(String(NEWCOMER));
      expect(logger.records.filter((r) => r.level === 'error')).toEqual([]);

      refusals.clear();
      dispatch.mockClear();
      await register.register(updates.text(NEWCOMER, 'ещё раз'));

      expect(ucs()).toEqual(['setDirectChannel']);
      expect((await found(NEWCOMER))?.directChannel).toBe('open');
    });

    test('сбой чтения человека после регистрации — он зарегистрирован, error без данных, без броска', async () => {
      subjectOf.mockImplementation(async () => {
        throw new TypeError(`чтение ${NEWCOMER} недоступно`);
      });

      await guests().register(updates.text(NEWCOMER, 'привет'));

      expect(await found(NEWCOMER)).toBeDefined();
      expect(ucs()).toEqual(['registerByTelegram']);
      const errors = logger.records.filter((r) => r.level === 'error');
      expect(errors).toHaveLength(1);
      expect(JSON.stringify(logger.records)).not.toContain(String(NEWCOMER));
    });

    test('нажатие кнопки — тоже зарегистрирован', async () => {
      await guests().register(updates.press(NEWCOMER, 'ab12', 1));

      expect(await found(NEWCOMER)).toBeDefined();
      expect(ucs()).toEqual(['registerByTelegram', 'setDirectChannel']);
    });

    test.each([
      ['одни пробелы', { first_name: '   ' }, { name: '   ' }],
      ['имени нет', {}, {}],
    ])(
      'имя из Telegram уходит в registerByTelegram как есть, без подстановок: %s',
      async (_, name, expected) => {
        await guests().register(
          rawMessage(
            { id: NEWCOMER, is_bot: false, ...name },
            { id: NEWCOMER, type: 'private' },
          ),
        );

        const call = dispatch.mock.calls.find(
          ([, command]) => command.uc === 'registerByTelegram',
        );
        expect(call?.[1].input).toStrictEqual({
          telegramId: NEWCOMER,
          ...expected,
        });
      },
    );

    test('username из Telegram — ник новой записи', async () => {
      await guests().register(textFrom(NEWCOMER, { username: 'anna_u7' }));

      expect((await found(NEWCOMER))?.nick).toBe('anna_u7');
    });

    test('два обращения новичка разом — одна запись, error нет', async () => {
      const register = guests();

      await Promise.all([
        register.register(updates.text(NEWCOMER, 'привет')),
        register.register(updates.text(NEWCOMER, 'ещё раз')),
      ]);

      expect(await recordsOf(NEWCOMER)).toBe(1);
      expect((await found(NEWCOMER))?.directChannel).toBe('open');
      expect(logger.records.filter((r) => r.level === 'error')).toEqual([]);
    });

    test('иной отказ — один вызов, error с кодом без telegramId, без броска', async () => {
      refusals.set('registerByTelegram', {
        code: 'USER_FORBIDDEN',
        kind: 'forbidden',
      });

      await guests().register(updates.text(NEWCOMER, 'привет'));

      const errors = logger.records.filter((r) => r.level === 'error');
      expect(ucs()).toEqual(['registerByTelegram']);
      expect(errors).toHaveLength(1);
      expect(JSON.stringify(errors)).toContain('USER_FORBIDDEN');
      expect(JSON.stringify(logger.records)).not.toContain(String(NEWCOMER));
    });

    test('сбой поиска человека — error без telegramId и текста ошибки, без броска, регистрации нет', async () => {
      dispatch.mockImplementation(async () => {
        throw new TypeError(`поиск ${NEWCOMER} недоступен`);
      });

      const admitted = await guests().register(
        updates.text(NEWCOMER, 'привет'),
      );

      // Поломка, а не молчащий сервис: дальше решает беседа.
      expect(admitted).toBe(true);
      expect(api.journal).toEqual([]);

      const errors = logger.records.filter((r) => r.level === 'error');
      expect(errors).toHaveLength(1);
      expect(JSON.stringify(errors)).toContain('TypeError');
      expect(JSON.stringify(logger.records)).not.toContain(String(NEWCOMER));
      expect(ucs()).toEqual([]);
      expect(await found(NEWCOMER)).toBeUndefined();
    });
  });

  describe('сервис людей молчит, в копии человека нет', () => {
    beforeEach(() => {
      refusals.set(LOOKUP, { code: 'SERVICE_UNAVAILABLE', kind: 'internal' });
    });

    const sent = () => api.chat(NEWCOMER).map((line) => line.text);

    test('сообщение — «попробуй через пару минут», апдейт дальше не идёт, не зарегистрирован; error с кодом без номера', async () => {
      const admitted = await guests().register(
        updates.text(NEWCOMER, 'привет'),
      );

      expect(admitted).toBe(false);
      expect(sent()).toEqual([UNKNOWN_PERSON]);
      expect(ucs()).toEqual([]);
      const errors = logger.records.filter((r) => r.level === 'error');
      expect(errors).toHaveLength(1);
      expect(JSON.stringify(errors)).toContain('SERVICE_UNAVAILABLE');
      expect(JSON.stringify(logger.records)).not.toContain(String(NEWCOMER));
    });

    test('нажатие — то же сообщение, кнопка перестаёт ждать', async () => {
      const press = updates.press(NEWCOMER, 'ab12', 1);

      const admitted = await guests().register(press);

      expect(admitted).toBe(false);
      expect(sent()).toEqual([UNKNOWN_PERSON]);
      expect(
        api.journal.filter((call) => call.method === 'answerCallbackQuery'),
      ).toMatchObject([
        { params: { callback_query_id: press.callback_query.id } },
      ]);
    });

    test.each(['kicked', 'member'] as const)(
      'статус бота в личке (%s) — апдейт дальше не идёт, ответа нет',
      async (status) => {
        const admitted = await guests().register(
          privateBotStatus(NEWCOMER, status),
        );

        expect(admitted).toBe(false);
        expect(api.journal).toEqual([]);
      },
    );
  });

  describe('кто не регистрируется', () => {
    test('другой чат (from.id ≠ chat.id) и бот-отправитель — никого', async () => {
      const register = guests();

      await register.register(
        rawMessage(
          { id: NEWCOMER, is_bot: false, first_name: 'А' },
          { id: 555, type: 'private' },
        ),
      );
      await register.register(
        rawMessage(
          { id: NEWCOMER, is_bot: true, first_name: 'Бот' },
          { id: NEWCOMER, type: 'private' },
        ),
      );

      expect(ucs()).toEqual([]);
      expect(await found(NEWCOMER)).toBeUndefined();
    });

    test('апдейт не по схеме — ничего, без броска и записи', async () => {
      const register = guests();

      await register.register(null);
      await register.register({ message: 'не объект' });
      await register.register({ update_id: 1, message: { from: { id: 'x' } } });

      expect(ucs()).toEqual([]);
      expect(logger.records).toEqual([]);
    });

    test.each([
      [
        'вступил в группу студентов',
        (user: number) => updates.joined(STUDENT_GROUP, user, user),
      ],
      [
        'вступил в группу сообщества',
        (user: number) => updates.joined(COMMUNITY_GROUP, user, user),
      ],
      [
        'бота добавили в группу',
        (user: number) => updates.botAdded(COMMUNITY_GROUP, user),
      ],
      [
        'заявка в группу студентов',
        (user: number) => updates.joinRequest(STUDENT_GROUP, user),
      ],
      [
        'текст в группе',
        (user: number) => updates.groupText(STUDENT_GROUP, user, 'привет'),
      ],
    ])(
      'из группы (%s) — ни регистрации, ни чтения, у знакомого ни одного вызова UC',
      async (_, make) => {
        const register = guests();

        expect(await register.register(make(NEWCOMER))).toBe(true);
        await register.register(make(KNOWN));

        expect(ucs()).toEqual([]);
        expect(lookups()).toBe(0);
        expect(await found(NEWCOMER)).toBeUndefined();
      },
    );
  });

  describe('ник знакомого', () => {
    test('сменился — один syncNick за самого человека', async () => {
      const before = await found(NICKED);

      await guests().register(textFrom(NICKED, { username: 'new_nick' }));

      expect(ucs().filter((uc) => uc === 'syncNick')).toHaveLength(1);
      expect(callerUuid('syncNick')).toBe(before?.uuid);
      expect((await found(NICKED))?.nick).toBe('new_nick');
    });

    test.each([
      ['тот же ник', NICKED, 'old_nick'],
      ['ника нет ни в записи, ни в Telegram', KNOWN, undefined],
    ])('без смены (%s) — syncNick не вызван', async (_, user, username) => {
      await guests().register(
        textFrom(user, username === undefined ? {} : { username }),
      );

      expect(ucs()).not.toContain('syncNick');
    });

    test('убран в Telegram — ник снят у человека', async () => {
      await guests().register(textFrom(NICKED));

      expect(ucs().filter((uc) => uc === 'syncNick')).toHaveLength(1);
      expect((await found(NICKED))?.nick).toBeUndefined();
    });

    test('отказ сверки — warn с кодом без данных, приём не падает, признак всё равно записан', async () => {
      refusals.set('syncNick', { code: 'VERSION_CONFLICT', kind: 'conflict' });

      expect(
        await guests().register(textFrom(NICKED, { username: 'new_nick' })),
      ).toBe(true);

      const warns = logger.records.filter((r) => r.level === 'warn');
      expect(warns).toHaveLength(1);
      const dump = JSON.stringify(logger.records);
      expect(dump).toContain('VERSION_CONFLICT');
      for (const secret of [String(NICKED), 'new_nick', 'old_nick', 'Ника']) {
        expect(dump).not.toContain(secret);
      }
      expect(logger.records.filter((r) => r.level === 'error')).toEqual([]);
      expect((await found(NICKED))?.nick).toBe('old_nick');
      expect((await found(NICKED))?.directChannel).toBe('open');
    });
  });

  describe('признак личного канала знакомого', () => {
    test('первое обращение (признака нет) — один setDirectChannel от имени человека, знакомый не регистрируется', async () => {
      const before = await found(KNOWN);

      await guests().register(updates.text(KNOWN, 'привет'));

      expect(ucs()).toEqual(['setDirectChannel']);
      expect(callerUuid('setDirectChannel')).toBe(before?.uuid);
      expect((await found(KNOWN))?.directChannel).toBe('open');
    });

    test('одно чтение человека на обращение, даже если расходятся и ник, и признак', async () => {
      await guests().register(textFrom(NICKED, { username: 'new_nick' }));

      expect(lookups()).toBe(1);
      expect(ucs()).toEqual(['syncNick', 'setDirectChannel']);
    });

    test('повторное обращение — ни одного вызова UC', async () => {
      const register = guests();
      await register.register(updates.text(KNOWN, 'привет'));
      expect(ucs()).toEqual(['setDirectChannel']);
      dispatch.mockClear();

      await register.register(updates.text(KNOWN, 'ещё раз'));

      expect(ucs()).toEqual([]);
    });

    test('отказ UC признака — warn с кодом без данных, error нет, приём не падает', async () => {
      refusals.set('setDirectChannel', {
        code: 'VERSION_CONFLICT',
        kind: 'conflict',
      });

      expect(await guests().register(updates.text(KNOWN, 'привет'))).toBe(true);

      const warns = logger.records.filter((r) => r.level === 'warn');
      expect(warns).toHaveLength(1);
      const dump = JSON.stringify(logger.records);
      expect(dump).toContain('VERSION_CONFLICT');
      expect(dump).not.toContain(String(KNOWN));
      expect(logger.records.filter((r) => r.level === 'error')).toEqual([]);
    });
  });

  describe('my_chat_member личного чата', () => {
    test('человек заблокировал бота — признак blocked', async () => {
      await guests().register(privateBotStatus(KNOWN, 'kicked'));

      expect(ucs()).toEqual(['setDirectChannel']);
      expect((await found(KNOWN))?.directChannel).toBe('blocked');
    });

    test('человек разблокировал бота — признак снова open', async () => {
      await blockedBefore(KNOWN);

      await guests().register(privateBotStatus(KNOWN, 'member'));

      expect(ucs()).toEqual(['setDirectChannel']);
      expect((await found(KNOWN))?.directChannel).toBe('open');
    });

    test('незнакомый — не регистрируется, UC не вызываются', async () => {
      await guests().register(privateBotStatus(NEWCOMER, 'kicked'));

      expect(ucs()).toEqual([]);
      expect(await found(NEWCOMER)).toBeUndefined();
    });

    test('разблокировал бота и сменил ник — один syncNick от имени человека', async () => {
      const before = await found(NICKED);

      await guests().register(privateBotStatus(NICKED, 'member', 'new_nick'));

      expect(ucs().filter((uc) => uc === 'syncNick')).toHaveLength(1);
      expect(callerUuid('syncNick')).toBe(before?.uuid);
      expect((await found(NICKED))?.nick).toBe('new_nick');
    });

    test.each([
      [
        'статус не про бота проекта',
        () => {
          const update = privateBotStatus(KNOWN, 'kicked');
          const other = { id: BOT + 1, is_bot: true, first_name: 'Чужой бот' };
          return {
            ...update,
            my_chat_member: {
              ...update.my_chat_member,
              new_chat_member: { user: other, status: 'kicked' },
            },
          };
        },
      ],
      [
        'чат не совпадает с отправителем',
        () => {
          const update = privateBotStatus(KNOWN, 'kicked');
          return {
            ...update,
            my_chat_member: {
              ...update.my_chat_member,
              chat: { id: ADDER, type: 'private' },
            },
          };
        },
      ],
      [
        'иной статус бота (left)',
        () => {
          const update = privateBotStatus(KNOWN, 'kicked');
          return {
            ...update,
            my_chat_member: {
              ...update.my_chat_member,
              new_chat_member: {
                ...update.my_chat_member.new_chat_member,
                status: 'left',
              },
            },
          };
        },
      ],
    ])('%s — игнор, признак не меняется', async (_, make) => {
      await guests().register(make());

      expect(ucs()).toEqual([]);
      expect((await found(KNOWN))?.directChannel).toBeUndefined();
    });
  });
});
