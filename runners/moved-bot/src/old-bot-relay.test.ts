import { describe, expect, test } from 'bun:test';
import { TextBuilder } from 'dmg-ui/chat-ui';
import {
  type BotApi,
  type BotApiResult,
  type SendMessageParams,
  TelegramMessenger,
} from 'dmg-ui/tg-bot';
import { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import { OldBotRelay } from './old-bot-relay';

const CHAT_NOT_FOUND = {
  ok: false,
  error_code: 400,
  description: 'Bad Request: chat not found',
} as const;
const CANNOT_INITIATE = {
  ok: false,
  error_code: 403,
  description: "Forbidden: bot can't initiate conversation with a user",
} as const;
const BLOCKED = {
  ok: false,
  error_code: 403,
  description: 'Forbidden: bot was blocked by the user',
} as const;

const NOTICE: SendMessageParams = { chat_id: 42, text: 'Открылся набор' };
const MOVED_LINE =
  'Этот бот переехал. Ответить можно в новом: @open_school_bot';
const OPEN_NEW = {
  text: 'Открыть новый бот',
  url: 'https://t.me/open_school_bot',
};

/** Старый и новый бот у одного человека: что ответит каждый и что ушло старому. */
class Bots {
  readonly viaOld: SendMessageParams[] = [];
  readonly log: string[] = [];
  readonly api: BotApi;

  constructor(
    private readonly next: BotApiResult<unknown>,
    private readonly old: () => Promise<BotApiResult<unknown>> = async () => ({
      ok: true,
      result: { message_id: 5 },
    }),
    env: Record<string, string> = { OLD_BOT_TOKEN: 'old', BOT_TOKEN: 'next' },
  ) {
    const api = new MemoryBotApi();
    api.sendMessage = async () => this.next;
    this.api = OldBotRelay.wrap(api, {
      env,
      username: 'open_school_bot',
      connect: () => ({
        sendMessage: (params) => {
          this.viaOld.push(params);
          return this.old();
        },
      }),
      logger: {
        info: (_source, message) => this.log.push(message),
        warn: (_source, message) => this.log.push(message),
      },
    });
  }
}

describe('OldBotRelay — старый бот доставляет то, что новый не может', () => {
  test('новый бот доставил — старый молчит, ответ прежний', async () => {
    const sent = { ok: true, result: { message_id: 9 } } as const;
    const bots = new Bots(sent);

    expect(await bots.api.sendMessage(NOTICE)).toEqual(sent);
    expect(bots.viaOld).toEqual([]);
  });

  test.each([CHAT_NOT_FOUND, CANNOT_INITIATE])(
    'человек новый бот не открывал ($description) — тот же текст от старого, строка о переезде и кнопка',
    async (refusal) => {
      const bots = new Bots(refusal);

      const result = await bots.api.sendMessage(NOTICE);

      expect(result.ok).toBe(true);
      expect(bots.viaOld).toEqual([
        {
          chat_id: 42,
          text: `Открылся набор\n\n${MOVED_LINE}`,
          reply_markup: { inline_keyboard: [[OPEN_NEW]] },
        },
      ]);
    },
  );

  test('id сообщения старого бота наружу не выходит: новый бот правил бы по нему чужое', async () => {
    const bots = new Bots(CHAT_NOT_FOUND);

    expect(await bots.api.sendMessage(NOTICE)).toEqual({
      ok: true,
      result: { message_id: OldBotRelay.FOREIGN_MESSAGE },
    });
  });

  test('кнопки уведомления в старом боте мертвы — уходят, ссылки остаются, выделение текста прежнее', async () => {
    const bots = new Bots(CHAT_NOT_FOUND);
    const link = { text: 'Войти в группу', url: 'https://t.me/+abc' };
    const entities = [{ type: 'bold', offset: 0, length: 8 }] as const;

    await bots.api.sendMessage({
      ...NOTICE,
      entities,
      link_preview_options: { is_disabled: true },
      reply_markup: {
        inline_keyboard: [[link], [{ text: 'Посмотреть', callback_data: 'x' }]],
      },
    });

    expect(bots.viaOld).toEqual([
      {
        chat_id: 42,
        text: `Открылся набор\n\n${MOVED_LINE}`,
        entities,
        link_preview_options: { is_disabled: true },
        reply_markup: { inline_keyboard: [[link], [OPEN_NEW]] },
      },
    ]);
  });

  test('строка о переезде не влезает в предел Telegram — текст без неё, кнопка есть', async () => {
    const bots = new Bots(CHAT_NOT_FOUND);
    const text = 'я'.repeat(4096);

    await bots.api.sendMessage({ ...NOTICE, text });

    expect(bots.viaOld).toEqual([
      {
        chat_id: 42,
        text,
        reply_markup: { inline_keyboard: [[OPEN_NEW]] },
      },
    ]);
  });

  test.each([
    ['человек сам заблокировал новый бот', BLOCKED, NOTICE],
    [
      'временный сбой Telegram',
      { ok: false, error_code: 429, description: 'Too Many Requests' } as const,
      NOTICE,
    ],
    ['группа, а не личный чат', CHAT_NOT_FOUND, { ...NOTICE, chat_id: -100 }],
  ])(
    '%s — старый бот молчит, отказ прежний',
    async (_name, refusal, params) => {
      const bots = new Bots(refusal);

      expect(await bots.api.sendMessage(params)).toEqual(refusal);
      expect(bots.viaOld).toEqual([]);
    },
  );

  test('старый тоже не смог — приложение видит отказ нового', async () => {
    const bots = new Bots(CHAT_NOT_FOUND, async () => BLOCKED);

    expect(await bots.api.sendMessage(NOTICE)).toEqual(CHAT_NOT_FOUND);
  });

  test('сбой сети у старого — отказ нового, в логе нет текста ошибки: в нём бывает токен', async () => {
    const bots = new Bots(CHAT_NOT_FOUND, async () => {
      throw new Error('https://api.telegram.org/botSECRET/sendMessage');
    });

    expect(await bots.api.sendMessage(NOTICE)).toEqual(CHAT_NOT_FOUND);
    expect(bots.log.join('\n')).not.toContain('SECRET');
    expect(bots.log).toHaveLength(1);
  });

  test('беседа пакета считает уведомление доставленным: повтор события второго сообщения не даст', async () => {
    const bots = new Bots(CHAT_NOT_FOUND);
    const quiet = { debug() {}, info() {}, warn() {}, error() {} };
    const messenger = new TelegramMessenger({ api: bots.api, logger: quiet });

    const delivery = await messenger.notify('42', {
      kind: 'text',
      text: TextBuilder.of('Открылся набор'),
      options: [],
    });

    expect(delivery.ok).toBe(true);
    expect(bots.viaOld).toHaveLength(1);
  });

  test('прочие вызовы идут новому боту как есть', async () => {
    const api = new MemoryBotApi();
    const wrapped = OldBotRelay.wrap(api, {
      env: { OLD_BOT_TOKEN: 'old', BOT_TOKEN: 'next' },
      username: 'open_school_bot',
      connect: () => new MemoryBotApi(),
      logger: { info: () => {}, warn: () => {} },
    });

    await wrapped.answerCallbackQuery({ callback_query_id: 'p' });

    expect(api.journal).toHaveLength(1);
    expect(api.journal[0]?.method).toBe('answerCallbackQuery');
  });

  test.each([
    ['токена старого бота нет', { BOT_TOKEN: 'next' }],
    ['оба токена — один бот', { OLD_BOT_TOKEN: 'next', BOT_TOKEN: 'next' }],
  ])('%s — обёртки нет', async (_name, env) => {
    const bots = new Bots(CHAT_NOT_FOUND, undefined, env);

    expect(await bots.api.sendMessage(NOTICE)).toEqual(CHAT_NOT_FOUND);
    expect(bots.viaOld).toEqual([]);
  });
});
