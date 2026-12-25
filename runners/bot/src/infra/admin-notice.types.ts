import type { Logger } from '@o-scl/assembly';

/** Узкий порт Bot API для сообщения администратору (подмножество `Api` grammy). */
export interface NoticeApi {
  sendMessage(chatId: number, text: string): Promise<unknown>;
}

/** Чем пользуется `AdminNotice`. */
export type AdminNoticeSpec = {
  /** Со своим сроком запроса: остановка бота ждёт и эту отправку. */
  readonly api: NoticeApi;
  readonly adminIds: readonly number[];
  readonly logger: Logger;
};
