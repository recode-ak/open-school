import { plugin } from 'bun';
import * as grammy from 'grammy';

/**
 * Предзагрузка процесса в тесте: клиенты grammY ходят на заменитель Telegram
 * по адресу `TELEGRAM_ROOT`. Сам `main.ts` — настоящий.
 */
const apiRoot = process.env.TELEGRAM_ROOT;
if (!apiRoot) throw new Error('TELEGRAM_ROOT обязателен');

class LocalApi extends grammy.Api {
  constructor(token: string) {
    super(token, { apiRoot });
  }
}

class LocalBot extends grammy.Bot {
  constructor(token: string) {
    super(token, { client: { apiRoot } });
  }
}

plugin({
  name: 'local-telegram',
  setup(build) {
    build.module('grammy', () => ({
      exports: { ...grammy, Api: LocalApi, Bot: LocalBot },
      loader: 'object',
    }));
  },
});
