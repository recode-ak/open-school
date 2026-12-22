import type {
  BotApi,
  BotApiRefusal,
  BotApiResult,
  InlineKeyboardMarkup,
  SendMessageParams,
} from 'dmg-ui/tg-bot';
import type { OldBotApi, OldBotRelaySpec } from './old-bot-relay.types';

/**
 * Запасная доставка старым ботом (D-DEBT-38, временно): личное сообщение
 * человеку, который новый бот не открывал, уходит от старого — со строкой о
 * переезде и кнопкой «Открыть новый бот». Приложение о старом боте не знает:
 * это обёртка порта Bot API. Снять — вернуть в `runners/bot/src/main.ts`
 * порт без обёртки и удалить `runners/moved-bot`.
 */
export class OldBotRelay {
  /**
   * Id, который приложение получает вместо id старого бота: у ботов в чате
   * с человеком своя нумерация, и правка по чужому id попала бы в другое
   * сообщение. Сообщения с таким id нет — правка получит отказ.
   */
  static readonly FOREIGN_MESSAGE = 2_147_483_647;

  private static readonly SOURCE = 'OldBotRelay';
  /** Предел текста сообщения Telegram, единицы UTF-16. */
  private static readonly TEXT_LIMIT = 4096;
  /**
   * Отказы «человек бота не открывал». «bot was blocked by the user» сюда не
   * входит: он сам решил не получать сообщений (Нурболат, 2026-12-22).
   */
  private static readonly NEVER_OPENED = [
    'chat not found',
    "bot can't initiate conversation with a user",
  ];

  private constructor(
    private readonly next: BotApi,
    private readonly old: OldBotApi,
    private readonly spec: OldBotRelaySpec,
  ) {}

  /** Порт нового бота с запасной доставкой; старого токена нет или он тот же — порт как есть. */
  static wrap(next: BotApi, spec: OldBotRelaySpec): BotApi {
    const { OLD_BOT_TOKEN: old, BOT_TOKEN: current } = spec.env;
    if (!old || old === current) return next;
    const relay = new OldBotRelay(next, spec.connect(old), spec);
    return new Proxy(next, {
      get: (api, name) => {
        if (name === 'sendMessage') return relay.send.bind(relay);
        const member: unknown = Reflect.get(api, name);
        return typeof member === 'function' ? member.bind(api) : member;
      },
    });
  }

  private async send(
    params: SendMessageParams,
  ): Promise<BotApiResult<unknown>> {
    const result = await this.next.sendMessage(params);
    if (result.ok || !OldBotRelay.neverOpened(params, result)) return result;
    return (await this.delivered(params))
      ? { ok: true, result: { message_id: OldBotRelay.FOREIGN_MESSAGE } }
      : result;
  }

  /** Личный чат (id группы отрицательный) и отказ «не открывал». */
  private static neverOpened(
    { chat_id }: SendMessageParams,
    { description }: BotApiRefusal,
  ): boolean {
    const text = description.toLowerCase();
    return (
      chat_id > 0 &&
      OldBotRelay.NEVER_OPENED.some((reason) => text.includes(reason))
    );
  }

  /** Не бросает: сбой старого бота — отказ нового, как без пересылки. */
  private async delivered(params: SendMessageParams): Promise<boolean> {
    const { logger } = this.spec;
    try {
      const sent = await this.old.sendMessage(this.forwarded(params));
      if (sent.ok) {
        logger.info(OldBotRelay.SOURCE, 'доставил старый бот');
        return true;
      }
      logger.warn(
        OldBotRelay.SOURCE,
        `старый бот не доставил: ${sent.error_code} ${sent.description}`,
      );
    } catch {
      // Ошибка сети не читается: в ней бывает адрес с токеном.
      logger.warn(OldBotRelay.SOURCE, 'старый бот не доставил: сбой сети');
    }
    return false;
  }

  /** То же сообщение от старого бота: строка о переезде — в конце, выделения текста не сдвигаются. */
  private forwarded(params: SendMessageParams): SendMessageParams {
    const moved = `${params.text}\n\nЭтот бот переехал. Ответить можно в новом: @${this.spec.username}`;
    return {
      ...params,
      text: moved.length > OldBotRelay.TEXT_LIMIT ? params.text : moved,
      reply_markup: this.keyboard(params.reply_markup),
    };
  }

  /** Кнопки-ссылки и «Открыть новый бот»; кнопки с данными нажатия в старом боте не работают. */
  private keyboard(markup?: InlineKeyboardMarkup): InlineKeyboardMarkup {
    const links = (markup?.inline_keyboard ?? [])
      .map((row) => row.filter((button) => 'url' in button))
      .filter((row) => row.length > 0);
    const open = {
      text: 'Открыть новый бот',
      url: `https://t.me/${this.spec.username}`,
    };
    return { inline_keyboard: [...links, [open]] };
  }
}
