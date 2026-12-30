import { type Logger, LogLevel } from './logger';
import { now } from './now';
import { TokenMask } from './token-mask';

const LEVEL_LABELS: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.ERROR]: 'ERROR',
};

/**
 * Логгер в консоль.
 * Использует console.log / console.warn / console.error. Токена бота в записи
 * нет, даже если он пришёл в ошибке внутри `meta`.
 */
export class ConsoleLogger implements Logger {
  /**
   * Уровень новых логгеров. Меняет точка входа (ARC-09): preload `bun test`
   * (`scripts/test-preload.ts`) ставит WARN, чтобы INFO-логи UC не засоряли
   * вывод тестов.
   */
  static defaultLevel: LogLevel = LogLevel.DEBUG;

  private level: LogLevel = ConsoleLogger.defaultLevel;
  private readonly sourceLevels = new Map<string, LogLevel>();

  setLogLevel(level: LogLevel): void {
    this.level = level;
  }

  getLogLevel(): LogLevel {
    return this.level;
  }

  setSourceLevel(source: string, level: LogLevel): void {
    this.sourceLevels.set(source, level);
  }

  debug(source: string, message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.DEBUG, source, message, meta);
  }

  info(source: string, message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, source, message, meta);
  }

  warn(source: string, message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.WARN, source, message, meta);
  }

  error(source: string, message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.ERROR, source, message, meta);
  }

  private getEffectiveLevel(source: string): LogLevel {
    return this.sourceLevels.get(source) ?? this.level;
  }

  private log(
    level: LogLevel,
    source: string,
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    if (level < this.getEffectiveLevel(source)) return;

    const ts = now().toISOString();
    const label = LEVEL_LABELS[level];
    const prefix = `[${ts}] [${label}] [${source}]`;
    const text = TokenMask.hide(message);
    const metaStr = meta ? ` ${TokenMask.hide(JSON.stringify(meta))}` : '';

    if (level >= LogLevel.ERROR) {
      console.error(prefix, text, metaStr);
    } else if (level >= LogLevel.WARN) {
      console.warn(prefix, text, metaStr);
    } else {
      console.log(prefix, text, metaStr);
    }
  }
}
