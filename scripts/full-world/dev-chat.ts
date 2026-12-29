import type { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import type { StagePerson } from './full-world.types';
import { TelegramStandIn } from './telegram-stand-in';

/** Пометка адресата dev-режима — первая строка. */
const MARK = /^→ (.+)\n/;

type Params = Record<string, unknown>;
type Line = { readonly chat: number; readonly message: number };
type Part = { from?: unknown; chat?: unknown; message?: Part } & Params;

/**
 * Dev-чат, где один аккаунт играет всех, — обратно по людям: сообщения и
 * правки ложатся в чаты персон, слова и нажатия персон уходят от dev-аккаунта.
 * Так кейс проходит в dev-режиме бота тем же исполнителем, что и без него.
 */
export class DevChat {
  private current: string | undefined;
  /** Номер в dev-чате → сообщение в чате персоны. */
  private readonly lines = new Map<number, Line>();

  constructor(
    private readonly api: MemoryBotApi,
    private readonly dev: number,
    private readonly people: Readonly<Record<string, StagePerson>>,
  ) {}

  /** Вызов бота; чужие dev-чату вызовы — как есть. */
  async perform(method: string, params: Params): Promise<unknown> {
    const call = TelegramStandIn.of(this.api);
    if (params.chat_id !== this.dev) return call(method, params);
    if (method !== 'sendMessage') {
      const line = this.lines.get(Number(params.message_id));
      if (line === undefined) return call(method, params);
      return call(method, {
        ...this.unmarked(params),
        chat_id: line.chat,
        message_id: line.message,
      });
    }
    const chat = this.addressee(String(params.text)) ?? this.dev;
    const sent = (await call(method, {
      ...this.unmarked(params),
      chat_id: chat,
    })) as { ok: boolean; result?: { message_id: number } };
    if (!sent.ok || sent.result === undefined) return sent;
    const id = this.lines.size + 1;
    this.lines.set(id, { chat, message: sent.result.message_id });
    const { dev } = this;
    return {
      ok: true,
      result: { ...sent.result, message_id: id, chat: { id: dev } },
    };
  }

  /** Апдейт персоны — апдейтами dev-аккаунта; играет другую — сперва `/persona`. */
  incoming(update: unknown): unknown[] {
    const { message, callback_query: press } = update as Record<string, Part>;
    const part = message ?? press;
    const chat = (message ?? press?.message)?.chat as { id: number };
    const key = this.keyOf(chat?.id);
    if (part === undefined || key === undefined) return [update];
    const from = { id: this.dev, is_bot: false, first_name: 'dev' };
    const own = { id: this.dev, type: 'private' };
    if (press?.message !== undefined) {
      const id = this.numberOf(chat.id, Number(press.message.message_id));
      const line = { ...press.message, message_id: id, chat: own };
      const query = { ...press, from, message: line };
      return [{ ...(update as Params), callback_query: query }];
    }
    const said = {
      ...(update as Params),
      message: { ...message, from, chat: own },
    };
    if (this.current === key) return [said];
    this.current = key;
    const text = `/persona ${key}`;
    return [{ ...said, message: { ...said.message, text } }, said];
  }

  private numberOf(chat: number, message: number): number {
    for (const [id, line] of this.lines) {
      if (line.chat === chat && line.message === message) return id;
    }
    throw new Error(`Dev-чат: сообщения ${message} чата ${chat} нет`);
  }

  private keyOf(chat: number): string | undefined {
    const known = Object.entries(this.people);
    return known.find(([, { telegram }]) => telegram === chat)?.[0];
  }

  private addressee(text: string): number | undefined {
    const name = MARK.exec(text)?.[1];
    return Object.values(this.people).find((it) => it.name === name)?.telegram;
  }

  private unmarked(params: Params): Params {
    const { text, entities } = params;
    if (typeof text !== 'string') return params;
    if (this.addressee(text) === undefined) return params;
    const mark = MARK.exec(text)?.[0].length ?? 0;
    const shifted = (entities as { offset: number }[] | undefined)?.map(
      (it) => ({ ...it, offset: it.offset - mark }),
    );
    return {
      ...params,
      text: text.slice(mark),
      ...(shifted === undefined ? {} : { entities: shifted }),
    };
  }
}
