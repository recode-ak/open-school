import { describe, expect, test } from 'bun:test';
import { createRequire } from 'node:module';
import { SHUTDOWN_DEADLINE_MS } from '../runners/bot/src/infra/bot-shutdown';

/**
 * Конфиг pm2 — только прод: бот запускается с `--env-file .env.production`,
 * а заданный процессу `NODE_ENV` файл не перезаписывает (D-DEBT-14). Любой
 * запуск по конфигу — с флагом окружения или без — обязан дать production.
 */
type Pm2App = {
  readonly name: string;
  readonly args: string;
  readonly env?: Record<string, string>;
  readonly env_production?: Record<string, string>;
  readonly kill_timeout?: number;
};

const require = createRequire(import.meta.url);
const config: { apps: Pm2App[] } = require('../pm2.config.cjs');
const bot = config.apps.find((app) => app.name === 'o-school-bot');

describe('pm2.config.cjs — окружение бота', () => {
  test('бот читает .env.production', () => {
    expect(bot?.args).toContain('--env-file .env.production');
  });

  test('запуск без --env production — тоже production', () => {
    expect(bot?.env?.NODE_ENV).toBe('production');
  });

  test('запуск с --env production — production', () => {
    expect(bot?.env_production?.NODE_ENV ?? bot?.env?.NODE_ENV).toBe(
      'production',
    );
  });
});

describe('pm2.config.cjs — остановка бота', () => {
  test('pm2 убивает процесс позже общего срока остановки: запись о брошенном успевает', () => {
    expect(SHUTDOWN_DEADLINE_MS).toBe(65_000);
    expect(bot?.kill_timeout).toBe(75_000);
  });
});

/**
 * Старый бот `@u7_school_bot` (D-DEBT-38) — второй процесс того же конфига:
 * то же окружение, своя точка входа; деплой перезапускает все app конфига.
 */
describe('pm2.config.cjs — старый бот o-school-moved-bot', () => {
  const moved = config.apps.find((app) => app.name === 'o-school-moved-bot');

  test('читает .env.production и запускает раннер moved-bot', async () => {
    expect(moved?.args).toBe(
      'run --env-file .env.production runners/moved-bot/src/main.ts',
    );
    expect(
      await Bun.file(
        new URL('../runners/moved-bot/src/main.ts', import.meta.url),
      ).exists(),
    ).toBe(true);
  });

  test('запуск без --env production — тоже production', () => {
    expect(moved?.env?.NODE_ENV).toBe('production');
  });
});
