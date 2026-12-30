import { ErrorText } from './error-text';

/**
 * Непойманная ошибка процесса: запись без токена бота и выход с кодом 1, на
 * старте и после него, — поднимет pm2. Сам Bun печатает такую ошибку мимо
 * логгеров, со всеми полями: у сетевого отказа это адрес Bot API с токеном.
 */
export class CrashLog {
  /** Первая строка точки входа. */
  install(): void {
    process.on('uncaughtException', (error, origin) =>
      this.crash(error, origin),
    );
    process.on('unhandledRejection', (error) =>
      this.crash(error, 'unhandledRejection'),
    );
  }

  private crash(error: unknown, origin: string): void {
    try {
      // Печать консоли синхронна и в pipe: `exit` запись не обрежет
      console.error(
        `Непойманная ошибка (${origin}), процесс завершается: ${ErrorText.of(error)}`,
      );
    } finally {
      process.exit(1);
    }
  }
}
