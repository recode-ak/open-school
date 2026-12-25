import { MemoryLogger } from 'dmg-core/testing';
import { type Logger, LogLevel } from '../logger';

/** Записи — в память; пороги ничего не отсекают. */
export class SilentLogger extends MemoryLogger implements Logger {
  setLogLevel(): void {}
  getLogLevel(): LogLevel {
    return LogLevel.DEBUG;
  }
  setSourceLevel(): void {}
}
