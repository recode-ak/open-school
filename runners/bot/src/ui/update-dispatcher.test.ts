import { describe, expect, test } from 'bun:test';
import { MemoryLogger } from 'dmg-core/testing';
import type { DevInbound } from 'dmg-ui/tg-bot/dev';
import { TestUpdates } from 'dmg-ui/tg-bot/testing';
import { Bot, BotError } from 'grammy';
import type { Update, UserFromGetMe } from 'grammy/types';
import { UpdateDispatcher } from './update-dispatcher';

// Приём апдейтов: единая дверь бота. Порядок в слоте очереди чата — приём
// dev-режима (ответ, апдейт или отказ), `/log_level` по принятому апдейту, затем
// беседа. Беседа, dev-режим и команда админа — подставные порты: здесь
// проверяется порядок и развод, а не их работа.

const PERSON = 1001;
const OTHER = 2002;
const DEV = 999_111;
const PERSONA = 1004;
const STUDENT_GROUP = -100_555_000_111;
const FOREIGN = -1_007_777_777_777;
const TOKEN = '123456:AAH-secret_token';
const BOT_INFO: UserFromGetMe = {
  id: 7_350_009_000,
  is_bot: true,
  first_name: 'Open School',
  username: 'open_school_test_bot',
  can_join_groups: true,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  has_topics_enabled: false,
  allows_users_to_create_topics: false,
};

const updates = new TestUpdates();

/** Обещание, которое разрешает `open`: точка, где тест держит или отпускает приём. */
const gate = () => {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
};

/** Автор и чат текущей персоны вместо dev-чата — как подмена dev-режима. */
const asPersona = (update: unknown): unknown => {
  const copy = structuredClone(update) as {
    message?: { from?: { id: number }; chat?: { id: number } };
  };
  if (copy.message?.from?.id !== DEV) return update;
  copy.message.from.id = PERSONA;
  if (copy.message.chat) copy.message.chat.id = PERSONA;
  return copy;
};

/** Текст сообщения апдейта; у прочих видов — пусто. */
const textOf = (update: unknown): string =>
  (update as { message?: { text?: string } }).message?.text ?? '';

type RigOptions = {
  /** Что делает беседа при приёме `n`-го апдейта (с 1): держит, бросает. */
  readonly onReceive?: (update: unknown, n: number) => Promise<void> | void;
  readonly reply?: (chat: number, text: string) => Promise<void> | void;
  /** Когда беседы отдали уведомления. */
  readonly settled?: Promise<void>;
  /** Приём dev-режима. */
  readonly dev?: (update: unknown) => DevInbound;
  /** Команда админа: что она признаёт своим и что отвечает (`undefined` — тишина). */
  readonly admin?: {
    readonly matches: (update: unknown) => boolean;
    readonly answer: (update: unknown) => string | undefined;
  };
};

/** Подмена личных апдейтов dev-чата персоной. */
const substituting = (update: unknown): DevInbound => ({
  kind: 'update',
  update: asPersona(update),
});

/** `/persona` — ответ в dev-чат, прочее — как есть. */
const answering = (update: unknown): DevInbound =>
  textOf(update) === '/persona'
    ? { kind: 'reply', reply: { chat_id: DEV, text: '🎭 роль' } }
    : { kind: 'update', update };

/** Диспетчер на подставных портах; всё, что они приняли, — в журналах. */
const rig = (options: RigOptions = {}) => {
  const journal: string[] = [];
  const received: unknown[] = [];
  const replies: { chat: number; text: string }[] = [];
  const seenByDev: unknown[] = [];
  const logger = new MemoryLogger();
  const bot = {
    receive: async (update: unknown) => {
      received.push(update);
      journal.push('беседа');
      await options.onReceive?.(update, received.length);
    },
    settled: async () => {
      await options.settled;
    },
  };
  const { dev: inbound } = options;
  const dev = inbound && {
    receive: async (update: unknown) => {
      seenByDev.push(update);
      return inbound(update);
    },
  };
  const dispatcher = new UpdateDispatcher({
    bot,
    studentChat: String(STUDENT_GROUP),
    reply: async (chat, text) => {
      replies.push({ chat, text });
      journal.push('ответ');
      await options.reply?.(chat, text);
    },
    logger,
    ...(dev ? { dev } : {}),
    ...(options.admin ? { admin: options.admin } : {}),
  });
  return {
    dispatcher,
    journal,
    received,
    replies,
    seenByDev,
    logger,
  };
};

/** Приём, который держит первый апдейт до `release`, остальные пропускает. */
const holdFirst = () => {
  const started = gate();
  const held = gate();
  return {
    started: started.opened,
    release: held.open,
    onReceive: async (_update: unknown, n: number) => {
      if (n !== 1) return;
      started.open();
      await held.opened;
    },
  };
};

/** Дать очереди шанс: всё, что могло пойти, уже пошло. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('UpdateDispatcher: очередь чата', () => {
  test('чаты друг друга не ждут', async () => {
    const held = holdFirst();
    const { dispatcher, received } = rig({ onReceive: held.onReceive });
    const busy = updates.text(PERSON, 'занят');
    const free = updates.text(OTHER, 'свободен');

    const pending = dispatcher.receive(busy);
    await held.started;
    await dispatcher.receive(free);

    expect(received).toEqual([busy, free]);
    held.release();
    await pending;
  });

  test('апдейты разных видов не бросают и доходят до беседы: правки, inline, чужие виды', async () => {
    const { dispatcher, received } = rig();
    const kinds: unknown[] = [
      {
        update_id: 1,
        edited_message: {
          message_id: 3,
          date: 0,
          chat: { id: PERSON, type: 'private' },
          from: { id: PERSON, is_bot: false, first_name: 'Тест' },
          text: 'правка',
        },
      },
      { update_id: 2, inline_query: { id: 'q', query: 'x', offset: '' } },
      { update_id: 3 },
      null,
      'апдейт',
    ];

    for (const update of kinds) await dispatcher.receive(update);

    expect(received).toEqual(kinds);
  });
});

describe('UpdateDispatcher: группы', () => {
  const kinds = (group: number) =>
    [
      ['вступил (chat_member)', () => updates.joined(group, PERSON, PERSON)],
      ['вышел (chat_member)', () => updates.left(group, PERSON, PERSON)],
      ['бота добавили (my_chat_member)', () => updates.botAdded(group, PERSON)],
      ['бота убрали (my_chat_member)', () => updates.botRemoved(group, PERSON)],
      ['заявка (chat_join_request)', () => updates.joinRequest(group, PERSON)],
      ['текст', () => updates.groupText(group, PERSON, 'привет')],
    ] as const;

  test.each([
    ['студентов', STUDENT_GROUP],
    ['прочая', FOREIGN],
  ])(
    'группа %s: каждый вид апдейта — беседе исходным объектом',
    async (_, group) => {
      for (const [, make] of kinds(group)) {
        const { dispatcher, received } = rig();
        const update = make();

        await dispatcher.receive(update);

        expect(received).toHaveLength(1);
        expect(received[0]).toBe(update);
      }
    },
  );

  test('dev-режим видит и группы: отказ до беседы не доходит, прочее — исходным объектом', async () => {
    const { dispatcher, received, seenByDev, replies } = rig({
      dev: (update) =>
        textOf(update) === 'чужой'
          ? { kind: 'ignored' }
          : { kind: 'update', update },
    });
    const refused = updates.groupText(STUDENT_GROUP, PERSONA, 'чужой');
    const own = updates.groupText(STUDENT_GROUP, DEV, '/persona');

    await dispatcher.receive(refused);
    await dispatcher.receive(own);

    expect(seenByDev).toEqual([refused, own]);
    expect(received).toHaveLength(1);
    expect(received[0]).toBe(own);
    expect(replies).toEqual([]);
  });

  test('второй апдейт группы студентов ждёт, пока беседа держит первый', async () => {
    const held = holdFirst();
    const { dispatcher, received } = rig({ onReceive: held.onReceive });
    const first = updates.joined(STUDENT_GROUP, PERSON, PERSON);
    const second = updates.left(STUDENT_GROUP, PERSON, PERSON);

    const pending = dispatcher.receive(first);
    await held.started;
    const next = dispatcher.receive(second);
    await settle();
    expect(received).toEqual([first]);

    held.release();
    await Promise.all([pending, next]);
    expect(received).toEqual([first, second]);
  });

  test('апдейт прочей группы очередь студентов не ждёт и доходит до беседы', async () => {
    const held = holdFirst();
    const { dispatcher, received } = rig({ onReceive: held.onReceive });
    const students = updates.joined(STUDENT_GROUP, PERSON, PERSON);
    const foreign = updates.joined(FOREIGN, OTHER, OTHER);

    const pending = dispatcher.receive(students);
    await held.started;
    await dispatcher.receive(foreign);

    expect(received).toEqual([students, foreign]);
    held.release();
    await pending;
  });
});

describe('UpdateDispatcher: dev', () => {
  test('без dev-режима апдейт и команда `/persona` идут беседе как есть', async () => {
    const { dispatcher, received, replies } = rig();
    const text = updates.text(DEV, '/persona');
    const press = updates.press(DEV, 'k3f9a1', 1);

    await dispatcher.receive(text);
    await dispatcher.receive(press);

    expect(received[0]).toBe(text);
    expect(received[1]).toBe(press);
    expect(replies).toEqual([]);
  });

  test('принятый апдейт — беседе тем, каким его отдал dev-режим', async () => {
    const { dispatcher, received, seenByDev } = rig({ dev: substituting });
    const original = updates.text(DEV, 'привет');

    await dispatcher.receive(original);

    expect(seenByDev).toEqual([original]);
    expect(received).toEqual([asPersona(original)]);
  });

  test('ответ команды — в чат ответа, беседе и команде админа не доходит', async () => {
    const asked: unknown[] = [];
    const { dispatcher, received, replies } = rig({
      // Чат ответа называет dev-режим, а не апдейт
      dev: () => ({
        kind: 'reply',
        reply: { chat_id: OTHER, text: '🎭 роль' },
      }),
      admin: {
        matches: (update) => {
          asked.push(update);
          return false;
        },
        answer: () => undefined,
      },
    });

    await dispatcher.receive(updates.text(DEV, '/persona'));

    expect(replies).toEqual([{ chat: OTHER, text: '🎭 роль' }]);
    expect(received).toEqual([]);
    expect(asked).toEqual([]);
  });

  test('отказ — тишина: ни беседы, ни команды админа, ни ответа', async () => {
    const { dispatcher, received, replies } = rig({
      dev: () => ({ kind: 'ignored' }),
      admin: { matches: () => true, answer: () => 'уровень' },
    });

    await dispatcher.receive(updates.text(PERSONA, '/log_level debug'));

    expect(received).toEqual([]);
    expect(replies).toEqual([]);
  });

  test('`/persona` ждёт, пока предыдущий апдейт того же чата передан беседе', async () => {
    const held = holdFirst();
    const { dispatcher, received, replies, journal } = rig({
      onReceive: held.onReceive,
      dev: answering,
    });

    const pending = dispatcher.receive(updates.press(DEV, 'k3f9a1', 1));
    await held.started;
    const command = dispatcher.receive(updates.text(DEV, '/persona'));
    await settle();
    expect(replies).toEqual([]);

    held.release();
    await Promise.all([pending, command]);
    expect(replies).toEqual([{ chat: DEV, text: '🎭 роль' }]);
    expect(received).toHaveLength(1);
    expect(journal).toEqual(['беседа', 'ответ']);
  });
});

describe('UpdateDispatcher: /log_level', () => {
  const adminOf = (reply: string | undefined, command = '/log_level') => ({
    matches: (update: unknown) => textOf(update).split(' ')[0] === command,
    answer: () => reply,
  });

  test('команда админа — ответ в чат апдейта, беседе не доходит', async () => {
    const { dispatcher, received, replies } = rig({
      admin: adminOf('✅ готово'),
    });

    await dispatcher.receive(updates.text(PERSON, '/log_level debug'));

    expect(replies).toEqual([{ chat: PERSON, text: '✅ готово' }]);
    expect(received).toEqual([]);
  });

  test('не админ — тишина: ни ответа, ни беседы', async () => {
    const { dispatcher, received, replies } = rig({
      admin: adminOf(undefined),
    });

    await dispatcher.receive(updates.text(PERSON, '/log_level debug'));

    expect(replies).toEqual([]);
    expect(received).toEqual([]);
  });

  test('не команда админа — беседе тот же апдейт', async () => {
    const { dispatcher, received, replies } = rig({
      admin: adminOf('✅ готово'),
    });
    const start = updates.text(PERSON, '/start');
    const similar = updates.text(PERSON, '/log_levels');

    await dispatcher.receive(start);
    await dispatcher.receive(similar);

    expect(received[0]).toBe(start);
    expect(received[1]).toBe(similar);
    expect(replies).toEqual([]);
  });

  test('автор — по подменённому апдейту, ответ — в реальный dev-чат', async () => {
    const taken: unknown[] = [];
    const { dispatcher, replies, received } = rig({
      dev: substituting,
      admin: {
        matches: (update) => {
          taken.push(update);
          return textOf(update) === '/log_level debug';
        },
        answer: (update) => {
          taken.push(update);
          const author = (update as { message: { from: { id: number } } })
            .message.from.id;
          return author === PERSONA ? '✅ персона-админ' : undefined;
        },
      },
    });
    const original = updates.text(DEV, '/log_level debug');

    await dispatcher.receive(original);

    expect(taken.length).toBeGreaterThan(0);
    for (const update of taken) expect(update).toEqual(asPersona(original));
    expect(replies).toEqual([{ chat: DEV, text: '✅ персона-админ' }]);
    expect(received).toEqual([]);
  });

  test('команда админа ждёт предыдущий апдейт своего чата', async () => {
    const held = holdFirst();
    const { dispatcher, replies } = rig({
      onReceive: held.onReceive,
      admin: adminOf('✅ готово'),
    });

    const pending = dispatcher.receive(updates.text(PERSON, 'привет'));
    await held.started;
    const command = dispatcher.receive(
      updates.text(PERSON, '/log_level debug'),
    );
    await settle();
    expect(replies).toEqual([]);

    held.release();
    await Promise.all([pending, command]);
    expect(replies).toHaveLength(1);
  });
});

describe('UpdateDispatcher: сбои', () => {
  test('сбой отправки ответа — не бросает; в лог имя ошибки, без текста и адреса с токеном', async () => {
    const { dispatcher, logger, received } = rig({
      dev: () => ({
        kind: 'reply',
        reply: { chat_id: DEV, text: '🎭 секретный ответ' },
      }),
      reply: () => {
        throw new TypeError(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
      },
    });

    await dispatcher.receive(updates.text(DEV, '/persona'));

    const dump = JSON.stringify(logger.records);
    expect(dump).toContain('TypeError');
    expect(dump).not.toContain(TOKEN);
    expect(dump).not.toContain('секретный ответ');
    expect(dump).not.toContain(String(DEV));
    expect(received).toEqual([]);
  });

  test('бросок беседы (по контракту недостижим) уходит вызывающему, очередь чата не встаёт', async () => {
    const { dispatcher, received } = rig({
      onReceive: (_update, n) => {
        if (n === 1) throw new Error('сбой беседы');
      },
    });
    const next = updates.text(PERSON, 'второй');

    await expect(
      dispatcher.receive(updates.text(PERSON, 'первый')),
    ).rejects.toThrow('сбой беседы');
    await dispatcher.receive(next);

    expect(received).toHaveLength(2);
    expect(received[1]).toBe(next);
  });
});

describe('UpdateDispatcher: принятое закончено', () => {
  test('апдейтов в работе нет, но беседы ещё отдают уведомления — `settled` ждёт их', async () => {
    const notified = gate();
    const { dispatcher } = rig({ settled: notified.opened });
    await dispatcher.receive(updates.text(PERSON, 'привет'));
    let settled = false;

    const waiting = dispatcher.settled().then(() => {
      settled = true;
    });
    await Bun.sleep(0);
    expect(dispatcher.pending).toBe(0);
    expect(settled).toBe(false);

    notified.open();
    await waiting;
    expect(settled).toBe(true);
  });
});

describe('UpdateDispatcher.install: единая точка установки в grammy', () => {
  const botOf = () => {
    const bot = new Bot('1:TEST', { botInfo: BOT_INFO });
    bot.api.config.use(async () => ({ ok: true, result: true }) as never);
    return bot;
  };

  const specOf = () => {
    const received: unknown[] = [];
    const logger = new MemoryLogger();
    return {
      received,
      logger,
      spec: {
        bot: {
          receive: async (update: unknown) => {
            received.push(update);
          },
          settled: async () => {},
        },
        studentChat: String(STUDENT_GROUP),
        logger,
      },
    };
  };

  test('апдейт grammy уходит диспетчеру и дальше по цепочке не идёт', async () => {
    const bot = botOf();
    const { spec, received } = specOf();
    const later: unknown[] = [];
    UpdateDispatcher.install(bot, spec);
    bot.use((ctx, next) => {
      later.push(ctx.update);
      return next();
    });
    const update = updates.text(PERSON, '/start');

    await bot.handleUpdate(update as unknown as Update);

    expect(received).toEqual([update]);
    expect(later).toEqual([]);
  });

  test('bot.catch: запись об ошибке без данных — ни текста апдейта, ни токена, ни telegramId', async () => {
    const bot = botOf();
    const { spec, logger } = specOf();
    UpdateDispatcher.install(bot, spec);
    const ctx = { update: updates.text(PERSON, 'секретный текст') };

    await bot.errorHandler(
      new BotError(
        new TypeError(`https://api.telegram.org/bot${TOKEN}/sendMessage`),
        ctx as never,
      ),
    );

    const errors = logger.records.filter((record) => record.level === 'error');
    expect(errors).toHaveLength(1);
    const dump = JSON.stringify(logger.records);
    expect(dump).toContain('TypeError');
    expect(dump).not.toContain(TOKEN);
    expect(dump).not.toContain('секретный текст');
    expect(dump).not.toContain(String(PERSON));
  });
});
