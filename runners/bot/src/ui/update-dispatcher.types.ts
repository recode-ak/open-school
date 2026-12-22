import type { ServerContext } from 'dmg-ui/server';
import type { DevInbound } from 'dmg-ui/tg-bot/dev';
import type { OpenSchoolBot } from './open-school-bot';

/** Dev-режим, как его видит диспетчер: ответ команды, апдейт беседе или отказ. */
export type UpdateDispatcherDev = {
  receive(update: unknown): Promise<DevInbound>;
};

/** Админ-команда (`/log_level`), как её видит диспетчер. */
export type UpdateDispatcherAdmin = {
  matches(update: unknown): boolean;
  /** Ответ админу; `undefined` — тишина. */
  answer(update: unknown): string | undefined;
};

/** Состав `UpdateDispatcher`: беседа, группы школы, порты ответа и dev. */
export type UpdateDispatcherSpec = {
  readonly bot: Pick<OpenSchoolBot, 'receive'>;
  /** Handle группы сообщества (`String(chat.id)`). */
  readonly communityChat: string;
  /** Handle группы студентов. */
  readonly studentChat: string;
  /** Отправка простого текста в чат; сбой не должен ломать приём. */
  readonly reply: (chat: number, text: string) => Promise<void>;
  readonly logger: ServerContext['logger'];
  /** Только на стенде dev. */
  readonly dev?: UpdateDispatcherDev;
  readonly admin?: UpdateDispatcherAdmin;
};

/** Состав для `install`: `reply` строится из `bot.api.sendMessage` самим диспетчером. */
export type UpdateDispatcherInstallSpec = Omit<UpdateDispatcherSpec, 'reply'>;
