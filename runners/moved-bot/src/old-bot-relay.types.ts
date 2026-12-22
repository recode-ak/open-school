import type { BotApi } from 'dmg-ui/tg-bot';

/** Старый бот для пересылки: ему нужна только отправка. */
export type OldBotApi = Pick<BotApi, 'sendMessage'>;

export type OldBotRelaySpec = {
  /** Окружение процесса: `OLD_BOT_TOKEN` — старый бот, `BOT_TOKEN` — новый. */
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Порт Bot API по токену старого бота. */
  readonly connect: (token: string) => OldBotApi;
  /** Username нового бота — куда зовёт сообщение. */
  readonly username: string;
  readonly logger: {
    info(source: string, message: string): void;
    warn(source: string, message: string): void;
  };
};
