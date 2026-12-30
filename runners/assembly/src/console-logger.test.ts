import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { ConsoleLogger } from './console-logger';
import { LogLevel } from './logger';

describe('ConsoleLogger — уровень по умолчанию', () => {
  const initial = ConsoleLogger.defaultLevel;
  afterEach(() => {
    ConsoleLogger.defaultLevel = initial;
  });

  test('новый логгер берёт уровень по умолчанию', () => {
    ConsoleLogger.defaultLevel = LogLevel.ERROR;
    expect(new ConsoleLogger().getLogLevel()).toBe(LogLevel.ERROR);
  });

  test('смена умолчания не трогает уже созданные логгеры', () => {
    ConsoleLogger.defaultLevel = LogLevel.DEBUG;
    const logger = new ConsoleLogger();
    ConsoleLogger.defaultLevel = LogLevel.WARN;
    expect(logger.getLogLevel()).toBe(LogLevel.DEBUG);
  });
});

describe('ConsoleLogger — токен бота', () => {
  const TOKEN = '123456789:FAKE-token_FAKE-token_FAKE-token_00';
  /** Сетевой отказ: Bun кладёт адрес запроса в поле `path`. */
  const network = Object.assign(new TypeError('обрыв'), {
    code: 'ECONNRESET',
    path: `https://api.telegram.org/bot${TOKEN}/sendMessage`,
  });

  test.each([
    ['ошибка сети', { error: network }],
    ['ошибка сети внутри другой', { error: { error: network } }],
  ])('%s в `meta` — код причины есть, токена нет', (_, meta) => {
    const print = spyOn(console, 'error').mockImplementation(() => {});
    try {
      new ConsoleLogger().error('main', `Сбой ${network.path}`, meta);

      const printed = Bun.inspect(print.mock.calls);
      expect(printed).toContain('ECONNRESET');
      expect(printed).not.toContain(TOKEN);
    } finally {
      print.mockRestore();
    }
  });
});
