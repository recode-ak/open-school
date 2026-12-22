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
    // Id группы отрицательный: старого бота в группах нет.
    if (result.ok || params.chat_id < 0 || !OldBotRelay.neverOpened(result)) {
      return result;
    }
    return (await this.delivered(params))
      ? { ok: true, result: { message_id: OldBotRelay.FOREIGN_MESSAGE } }
      : result;
  }

  /** Человек бота не открывал. */
  private static neverOpened({ description }: BotApiRefusal): boolean {
    const text = description.toLowerCase();
    return OldBotRelay.NEVER_OPENED.some((reason) => text.includes(reason));
  }

  /** Человек боту недоступен: не открывал, заблокировал или удалён. */
  private static unreachable(refusal: BotApiRefusal): boolean {
    return refusal.error_code === 403 || OldBotRelay.neverOpened(refusal);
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
      // Человек недоступен и старому — обычный итог; `warn` уходит админам в Telegram.
      const level = OldBotRelay.unreachable(sent) ? 'info' : 'warn';
      logger[level](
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
    const links = OldBotRelay.links(params.reply_markup);
    const moved = `${params.text}\n\n${this.movedLine(links.length > 0)}`;
    const open = {
      text: 'Открыть новый бот',
      url: `https://t.me/${this.spec.username}`,
    };
    return {
      ...params,
      text: moved.length > OldBotRelay.TEXT_LIMIT ? params.text : moved,
      reply_markup: { inline_keyboard: [[open], ...links] },
    };
  }

  /**
   * Ссылки уведомлений ведут в группу студентов, а заявку того, кто новый
   * бот не открыл, школа отклоняет: со ссылкой строка называет порядок.
   */
  private movedLine(linked: boolean): string {
    const { username } = this.spec;
    return linked
      ? `Этот бот переехал. Сначала открой новый, @${username}, и нажми «Старт», потом перейди по ссылке ниже.`
      : `Этот бот переехал. Ответить можно в новом: @${username}`;
  }

  /** Кнопки-ссылки; кнопки с данными нажатия в старом боте не работают. */
  private static links(
    markup?: InlineKeyboardMarkup,
  ): InlineKeyboardMarkup['inline_keyboard'] {
    return (markup?.inline_keyboard ?? [])
      .map((row) => row.filter((button) => 'url' in button))
      .filter((row) => row.length > 0);
  }
}
