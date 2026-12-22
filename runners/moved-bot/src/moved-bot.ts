import type {
  MovedBotTarget,
  MovedMessage,
  MovedReply,
  MovedUpdate,
} from './moved-bot.types';

/**
 * Старый бот `@u7_school_bot` после переезда платформы на свой бот
 * (D-DEBT-38): на любое действие человека в личке — одно сообщение «бот
 * переехал» со ссылкой на новый. Данных не читает и не пишет, кто перешёл,
 * не учитывает. В группах молчит: ответ на каждое сообщение группы — спам.
 */
export class MovedBot {
  /** Ключ ссылки `?start=` по правилам Telegram. */
  private static readonly START_KEY = /^\/start ([A-Za-z0-9_-]{1,64})$/;

  constructor(private readonly target: MovedBotTarget) {}

  /** Ответ на апдейт; `undefined` — молчать. */
  reply(update: MovedUpdate): MovedReply | undefined {
    const press = update.callback_query;
    if (press !== undefined) {
      return {
        ...this.message(press.from.id, this.link()),
        press: { id: press.id, notice: `Бот переехал: ${this.handle()}` },
      };
    }
    const message = update.message ?? update.edited_message;
    if (message === undefined || message.chat.type !== 'private') {
      return undefined;
    }
    return this.message(message.chat.id, this.link(MovedBot.startKey(message)));
  }

  /** Сообщение рассылки (`MovedBroadcast`): тот же текст, кнопка — на новый бот без ключа. */
  announcement(chatId: number): MovedReply {
    return this.message(chatId, this.link());
  }

  private message(chatId: number, url: string): MovedReply {
    return {
      chatId,
      text: [
        `🏠 Бот переехал: ${this.handle()}`,
        'Школа называется U7 School, а платформа, на которой она работает, — Open School: она не только для этой школы. Поэтому у платформы теперь свой бот с новым именем.',
        'Твой профиль, курсы и прогресс на месте — открой новый бот и нажми «Старт». Важное я пока перешлю и сюда, но ответить можно только там.',
      ].join('\n\n'),
      button: { text: 'Открыть новый бот', url },
    };
  }

  private handle(): string {
    return `@${this.target.username}`;
  }

  private link(startKey?: string): string {
    const base = `https://t.me/${this.target.username}`;
    return startKey === undefined ? base : `${base}?start=${startKey}`;
  }

  private static startKey(message: MovedMessage): string | undefined {
    return message.text?.match(MovedBot.START_KEY)?.[1];
  }
}
