import { describe, expect, spyOn, test } from 'bun:test';
import { LogLevel } from '@o-scl/assembly';
import { GrammyError, HttpError } from 'grammy';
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

  test.each(['ask', 'agent-usage', 'admin-notice'])(
    '%s: сбой поставщика и отправки — не администраторам в личку, поломка — да',
    (source) => {
      const { logger, sent } = loggerOf();
      logger.warn(source, 'Модель не ответила');
      expect(sent).toEqual([]);
      logger.error(source, 'Набор сломан');
      expect(sent).toHaveLength(2);
    },
  );

  test.each(['polis.getPolis', 'projects.createProject'])(
    '%s: каждый вызов молчащего polis — не администраторам в личку; сбой задания — им',
    (source) => {
      const { logger, sent } = loggerOf();
      logger.warn(source, 'Сервис недоступен: нет ответа');
      expect(sent).toEqual([]);
      logger.error('finishPolisSteps', 'Начатое действие не доведено');
      expect(sent).toHaveLength(2);
    },
  );

  test('токен бота в сообщении и в `meta` — не администраторам', () => {
    const token = '123456789:FAKE-token_FAKE-token_FAKE-token_00';
    const path = `https://api.telegram.org/bot${token}/sendMessage`;
    const { logger, sent } = loggerOf();
    logger.error('main', `Сбой ${path}`, {
      error: Object.assign(new TypeError('обрыв'), {
        code: 'ECONNRESET',
        path,
      }),
    });
    expect(sent[0]?.text).toContain('ECONNRESET');
    expect(sent[0]?.text).not.toContain(token);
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

describe('TelegramLogger — отказ отправки в логе', () => {
  const TOKEN = '123456789:FAKE-token_FAKE-token_FAKE-token_00';

  /** Что напечатал процесс, когда `sendMessage` отказал этой ошибкой. */
  const printedOn = async (refusal: Error): Promise<string> => {
    const print = spyOn(console, 'error').mockImplementation(() => {});
    try {
      const bot = { api: { sendMessage: () => Promise.reject(refusal) } };
      TelegramLogger.forAdmins(bot as never, [1]).error('main', 'Сбой');
      await Bun.sleep(0);
      // Печать консоли: объект выводится со всеми полями и причиной.
      return print.mock.calls
        .flat()
        .map((arg) => (typeof arg === 'string' ? arg : Bun.inspect(arg)))
        .join(' ');
    } finally {
      print.mockRestore();
    }
  };

  /** Сетевой отказ: Bun кладёт адрес запроса в `path` причины. */
  const network = (cause: object) =>
    new HttpError(
      "Network request for 'sendMessage' failed!",
      Object.assign(new TypeError('The socket connection was closed'), {
        path: `https://api.telegram.org/bot${TOKEN}/sendMessage`,
        ...cause,
      }),
    );

  test('обрыв связи — отказ и код причины, без адреса с токеном', async () => {
    const refusal = network({ code: 'ECONNRESET' });
    expect(Bun.inspect(refusal)).toContain(TOKEN);

    const printed = await printedOn(refusal);

    expect(printed).toContain('Не удалось отправить сообщение админу 1');
    expect(printed).toContain("Network request for 'sendMessage' failed!");
    expect(printed).toContain('ECONNRESET');
    expect(printed).not.toContain(TOKEN);
  });

  test('таймаут grammY — его слова', async () => {
    const printed = await printedOn(
      new HttpError(
        "Network request for 'sendMessage' failed!",
        new Error("Request to 'sendMessage' timed out after 10 seconds"),
      ),
    );

    expect(printed).toContain('timed out after 10 seconds');
  });

  test('адрес в словах причины — без токена', async () => {
    const printed = await printedOn(
      new HttpError('Сеть', new Error(`запрос /bot${TOKEN}/sendMessage`)),
    );

    expect(printed).toContain('запрос /bot***/sendMessage');
  });

  test('отказ Telegram — его код и описание', async () => {
    const printed = await printedOn(
      new GrammyError(
        "Call to 'sendMessage' failed!",
        { ok: false, error_code: 403, description: 'Forbidden: blocked' },
        'sendMessage',
        {},
      ),
    );

    expect(printed).toContain('403: Forbidden: blocked');
  });

  test('чужая ошибка — целиком, со стеком, без токена', async () => {
    const printed = await printedOn(new RangeError(`сбой bot${TOKEN}`));

    expect(printed).toContain('RangeError: сбой bot***');
    expect(printed).toContain('telegram-logger.test.ts');
    expect(printed).not.toContain(TOKEN);
  });
});
