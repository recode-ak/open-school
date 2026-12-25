import { beforeEach, describe, expect, test } from 'bun:test';
import { WorldLogger } from '../../tests/helpers/world-logger';
import { AdminNotice } from './admin-notice';

const TOKEN = '123456:AAH-secret_token';

describe('AdminNotice', () => {
  let logger: WorldLogger;
  let sent: unknown[][];
  let failing: number[];

  const notice = (...adminIds: number[]) =>
    new AdminNotice({
      api: {
        sendMessage: async (...args: unknown[]) => {
          sent.push(args);
          if (failing.includes(Number(args[0]))) throw new TypeError(TOKEN);
        },
      },
      adminIds,
      logger,
    });

  beforeEach(() => {
    logger = new WorldLogger([]);
    sent = [];
    failing = [];
  });

  test('каждому администратору — текст как есть, без разметки', async () => {
    expect(await notice(1, 2).send('Осталось $1,84 <b>')).toBe(true);
    expect(sent).toEqual([
      [1, 'Осталось $1,84 <b>'],
      [2, 'Осталось $1,84 <b>'],
    ]);
  });

  test('одному не дошло — дошло; никому — нет; в логе имя ошибки без её текста', async () => {
    failing = [1];
    expect(await notice(1, 2).send('Текст')).toBe(true);
    expect(logger.records.map(({ source }) => source)).toEqual([
      'admin-notice',
    ]);
    failing = [1, 2];
    expect(await notice(1, 2).send('Текст')).toBe(false);
    expect(JSON.stringify(logger.records)).toContain('TypeError');
    expect(JSON.stringify(logger.records)).not.toContain(TOKEN);
  });
});
