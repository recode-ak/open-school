import { describe, expect, test } from 'bun:test';
import { LogLevel } from '@o-scl/assembly';
import { TelegramLogger } from './telegram-logger';

/** Логгер двух администраторов и отправленное им. */
const loggerOf = () => {
  const sent: { to: number; text: string }[] = [];
  const bot = {
    api: {
      sendMessage: async (to: number, text: string) => {
        sent.push({ to, text });
      },
    },
  };
  return { logger: TelegramLogger.forAdmins(bot as never, [1, 2]), sent };
};

describe('TelegramLogger.forAdmins', () => {
  test('error приложения — каждому администратору, с причиной', () => {
    const { logger, sent } = loggerOf();
    logger.error('open-school-app', 'Агент не отвечает', { reason: 'no_key' });
    expect(sent.map(({ to }) => to)).toEqual([1, 2]);
    expect(sent[0]?.text).toContain('Агент не отвечает');
    expect(sent[0]?.text).toContain('no_key');
  });

  test('неудача модели на вопрос — не каждому администратору в личку, поломка — да', () => {
    const { logger, sent } = loggerOf();
    logger.warn('ask', 'Модель не ответила');
    expect(sent).toEqual([]);
    logger.error('ask', 'Набор сломан');
    expect(sent).toHaveLength(2);
  });

  test('info — только от main и top-menu', () => {
    const { logger, sent } = loggerOf();
    logger.info('stream', 'Пустяк');
    expect(sent).toEqual([]);
    logger.info('main', 'Старт');
    logger.info('top-menu', 'Меню');
    expect(sent).toHaveLength(4);
    expect(logger.getLogLevel()).toBe(LogLevel.WARN);
  });
});
