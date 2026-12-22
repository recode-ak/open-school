import { type Logger, LogLevel } from '@o-scl/assembly';
import { MemoryLogger } from 'dmg-core/testing';

/** Лог мира: записи — как у `MemoryLogger`, уровень — запоминается и ничего не отсекает. */
export class WorldLogger extends MemoryLogger implements Logger {
  private level = LogLevel.DEBUG;

  setLogLevel(level: LogLevel): void {
    this.level = level;
  }

  getLogLevel(): LogLevel {
    return this.level;
  }

  setSourceLevel(): void {}
}
