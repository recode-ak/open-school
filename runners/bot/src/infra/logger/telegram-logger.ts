import { ErrorText, type Logger, LogLevel, TokenMask } from '@o-scl/assembly';
import { PolisModuleDef } from '@o-scl/domain/polis/contract';
import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { type Bot, GrammyError, HttpError } from 'grammy';
import type { BotContext } from '../../context';

const LEVEL_EMOJI: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: '🔍',
  [LogLevel.INFO]: 'ℹ️',
  [LogLevel.WARN]: '⚠️',
  [LogLevel.ERROR]: '🚨',
};

const LEVEL_LABEL: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'ПРЕДУПРЕЖДЕНИЕ',
  [LogLevel.ERROR]: 'КРИТИЧЕСКАЯ ОШИБКА',
};

/** Источники, для которых INFO отправляется в Telegram */
const TOP_LEVEL_SOURCES: string[] = [];
// По умолчанию пусто — администратор явно добавляет источники через setSourceLevel.

/**
 * Логгер, отправляющий сообщения администраторам бота в Telegram.
 *
 * - WARN, ERROR — отправляются со всех источников
 * - INFO — только от top-level источников (top-menu, api-app)
 * - DEBUG — не отправляется
 *
 * Per-source уровни можно переопределить через setSourceLevel.
 */
export class TelegramLogger implements Logger {
  private readonly bot: Bot<BotContext>;
  private readonly adminIds: number[];
  private level: LogLevel = LogLevel.WARN; // по умолчанию — только WARN/ERROR; INFO — per-source
  private readonly sourceLevels = new Map<string, LogLevel>();

  constructor(bot: Bot<BotContext>, adminIds: number[]) {
    this.bot = bot;
    this.adminIds = adminIds;

    // По умолчанию: INFO только от top-level источников
    for (const src of TOP_LEVEL_SOURCES) {
      this.sourceLevels.set(src, LogLevel.INFO);
    }
  }

  /** Логгер администраторов с порогами бота по источникам. */
  static forAdmins(bot: Bot<BotContext>, adminIds: number[]): TelegramLogger {
    const logger = new TelegramLogger(bot, adminIds);
    // INFO в Telegram — только от явно разрешённых источников
    logger.setSourceLevel('main', LogLevel.INFO);
    logger.setSourceLevel('top-menu', LogLevel.INFO);
    // Агент: неудача на вопрос, непрочитанный баланс и недошедшее сообщение —
    // `warn`, при сбое DeepSeek их поток; в личку — только поломка. Число
    // неудач — в отчёте недели.
    for (const source of ['ask', 'agent-usage', 'admin-notice']) {
      logger.setSourceLevel(source, LogLevel.ERROR);
    }
    // Молчащий polis — `warn` на каждый вызов, а зовёт его почти каждый экран.
    for (const module of [PolisModuleDef, ProjectsModuleDef]) {
      for (const { name } of module.useCases) {
        logger.setSourceLevel(`${module.name}.${name}`, LogLevel.ERROR);
      }
    }
    return logger;
  }

  setLogLevel(level: LogLevel): void {
    this.level = level;
  }

  getLogLevel(): LogLevel {
    return this.level;
  }

  setSourceLevel(source: string, level: LogLevel): void {
    this.sourceLevels.set(source, level);
  }

  debug(
    _source: string,
    _message: string,
    _meta?: Record<string, unknown>,
  ): void {
    // Не отправляем DEBUG в Telegram
  }

  info(source: string, message: string, meta?: Record<string, unknown>): void {
    if (LogLevel.INFO < this.effectiveLevel(source)) return;
    this.send(LogLevel.INFO, source, message, meta);
  }

  warn(source: string, message: string, meta?: Record<string, unknown>): void {
    if (LogLevel.WARN < this.effectiveLevel(source)) return;
    this.send(LogLevel.WARN, source, message, meta);
  }

  error(source: string, message: string, meta?: Record<string, unknown>): void {
    if (LogLevel.ERROR < this.effectiveLevel(source)) return;
    this.send(LogLevel.ERROR, source, message, meta);
  }

  private effectiveLevel(source: string): LogLevel {
    return this.sourceLevels.get(source) ?? this.level;
  }

  private send(
    level: LogLevel,
    source: string,
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    const emoji = LEVEL_EMOJI[level];
    const label = LEVEL_LABEL[level];
    const fullMessage = TokenMask.hide(
      [
        `${emoji} <b>${this.escapeHtml(label)}</b>`,
        `<b>Источник:</b> <code>${this.escapeHtml(source)}</code>`,
        `<b>Сообщение:</b> ${this.escapeHtml(message)}`,
        meta
          ? `<b>Мета:</b> <code>${this.escapeHtml(JSON.stringify(meta))}</code>`
          : '',
      ].join('\n'),
    );

    for (const adminId of this.adminIds) {
      this.bot.api
        .sendMessage(adminId, fullMessage, { parse_mode: 'HTML' })
        .catch((err) => {
          console.error(
            `[TelegramLogger] Не удалось отправить сообщение админу ${adminId}:`,
            TelegramLogger.reason(err),
          );
        });
    }
  }

  /**
   * Причина отказа. Отказ Telegram и сети — словами: сама ошибка сети несёт
   * внутри адрес Bot API с токеном. Прочее — целиком: сбой ищут по стеку.
   */
  private static reason(error: unknown): string {
    if (error instanceof GrammyError) return error.message;
    if (error instanceof HttpError) {
      return TokenMask.hide(
        `${error.message} (${TelegramLogger.causeOf(error.error)})`,
      );
    }
    return ErrorText.of(error);
  }

  /** Слова причины и код (`ECONNRESET`), нет кода — имя; Bun пишет код и сам. */
  private static causeOf(cause: unknown): string {
    if (!(cause instanceof Error)) return String(cause);
    const code =
      'code' in cause && typeof cause.code === 'string'
        ? cause.code
        : cause.name;
    return cause.message.includes(code)
      ? cause.message
      : `${code}: ${cause.message}`;
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
