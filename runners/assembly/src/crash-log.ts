import { TokenMask } from './token-mask';

/**
 * Последняя запись процесса о непойманной ошибке. Сам Bun печатает её мимо
 * логгеров, со всеми полями, — у сетевого отказа это адрес Bot API с токеном.
 * Печать та же, но без токена, и процесс падает с кодом 1 тогда же, когда упал
 * бы без обработчика: сорвался сам `main.ts` или старт окончен — сразу,
 * фоновый сбой во время старта — по его концу.
 */
export class CrashLog {
  private isStarted = false;
  private hasFailed = false;

  /** Первая строка точки входа. */
  install(): void {
    process.on('uncaughtException', (error, origin) =>
      // Bun: `unhandledRejection` здесь — сорвался сам модуль входа
      this.crash(error, origin === 'unhandledRejection'),
    );
    process.on('unhandledRejection', (error) => this.crash(error, false));
  }

  /** Последняя строка точки входа: старт окончен. */
  started(): void {
    if (this.hasFailed) process.exit(1);
    this.isStarted = true;
  }

  private crash(error: unknown, isEntry: boolean): void {
    console.error(TokenMask.hide(Bun.inspect(error)));
    if (isEntry || this.isStarted) process.exit(1);
    this.hasFailed = true;
  }
}
