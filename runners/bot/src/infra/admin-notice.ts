import type { AdminNoticeSpec } from './admin-notice.types';

/**
 * Сообщение администраторам в личку с итогом отправки. Запись в лог
 * (`TelegramLogger`) не годится: она добавляет «Источник» и «Мета», а о
 * недошедшем не сообщает.
 */
export class AdminNotice {
  constructor(private readonly spec: AdminNoticeSpec) {}

  /** `true` — дошло хотя бы одному. */
  async send(text: string): Promise<boolean> {
    const reached = await Promise.all(
      this.spec.adminIds.map((id) => this.sendTo(id, text)),
    );
    return reached.includes(true);
  }

  private async sendTo(id: number, text: string): Promise<boolean> {
    try {
      await this.spec.api.sendMessage(id, text);
      return true;
    } catch (error) {
      // Текст ошибки сети — адрес Bot API с токеном: в лог только имя
      this.spec.logger.warn('admin-notice', 'Сообщение не дошло', {
        error: error instanceof Error ? error.name : typeof error,
      });
      return false;
    }
  }
}
