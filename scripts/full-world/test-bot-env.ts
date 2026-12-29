import { parseEnv } from 'node:util';

const OWN = [
  'BOT_TOKEN',
  'COMMUNITY_GROUP_URL',
  'COMMUNITY_GROUP_ID',
  'STUDENT_GROUP_ID',
  'STUDENT_GROUP_INVITE',
  'DEV_TELEGRAM_ID',
] as const;

/**
 * Что живой мир берёт из `.env.development`: токен и группы тестового бота и
 * аккаунт того, кто смотрит. Остальное в файле — ключи и адреса соседей — боту
 * мира не достаётся.
 */
export class TestBotEnv {
  constructor(private readonly file: string) {}

  async read(): Promise<Record<string, string>> {
    const env = Bun.file(this.file);
    if (!(await env.exists())) {
      throw new Error(`Живой мир: нет ${this.file} — назови его: --env <файл>`);
    }
    return TestBotEnv.parse(await env.text());
  }

  static parse(text: string): Record<string, string> {
    const all = parseEnv(text);
    const missing = OWN.filter((name) => !all[name]);
    if (missing.length > 0) {
      throw new Error(`Живой мир: в env-файле нет: ${missing.join(', ')}`);
    }
    return Object.fromEntries(OWN.map((name) => [name, all[name] ?? '']));
  }
}
