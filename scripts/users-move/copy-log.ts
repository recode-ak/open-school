import { ConsoleLogger } from '@o-scl/assembly';

/**
 * Журнал подключения к сервису людей, пока идёт `copy`. В терминал не пишет
 * ничего: на ответ не по договору пакет кладёт в журнал сообщение схемы, а оно
 * цитирует значение — номер или пояс человека. Помнит одно — почему не
 * записался файл: наружу подключение об этом не говорит.
 */
export class UsersMoveCopyLog extends ConsoleLogger {
  private code: string | undefined;

  /** Код сбоя диска (`EACCES`, `ENOSPC`); нет — файл писался. */
  get unsaved(): string | undefined {
    return this.code;
  }

  override debug(): void {}
  override info(): void {}
  override warn(): void {}

  override error(
    _source: string,
    _message: string,
    meta: Record<string, unknown> = {},
  ): void {
    this.code ??= /^E[A-Z\d]+(?=:)/.exec(String(meta.message))?.[0];
  }
}
