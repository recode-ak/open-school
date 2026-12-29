import type { MemoryBotApi, TelegramWorldNode } from 'dmg-ui/tg-bot/testing';
import type { FullWorld } from './full-world';
import type { TelegramStandIn } from './telegram-stand-in';
import { WorldProcess } from './world-process';

/** Чего ждать после действия: `seen` — видно ли, `ms` — сколько терпеть. */
export type WorldHint = { readonly seen: () => boolean; readonly ms: number };

/** Сколько журнал Telegram молчит, чтобы считать ответ законченным. */
const QUIET_MS = 250;
const ANSWER_MS = 4000;

/**
 * Бот-процесс узлом `TelegramWorld`: апдейты уходят через заменителя, оседание —
 * не конец обещаний, как в одном процессе, а видимый ответ. `incoming` —
 * переводчик апдейта: в dev-режиме персоны говорят от одного аккаунта.
 */
export class FullWorldNode implements TelegramWorldNode {
  /** Ожидания следующих действий по порядку; кончились — ждём любого ответа. */
  hints: (WorldHint | undefined)[] = [];
  private before = 0;

  constructor(
    private readonly world: FullWorld,
    private readonly telegram: TelegramStandIn,
    private readonly api: MemoryBotApi,
    private readonly incoming: (update: unknown) => unknown[],
  ) {}

  start(): Promise<void> {
    return this.world.startBot();
  }

  async receive(update: unknown): Promise<void> {
    this.before = this.api.journal.length;
    this.telegram.push(this.incoming(update));
  }

  async settled(): Promise<void> {
    const { api } = this;
    await WorldProcess.until(
      () => `бот не взял апдейт\n${this.world.bot.tail()}`,
      () => this.isTaken(),
    );
    const hint = this.hints.shift();
    const isAnswered = hint?.seen ?? (() => api.journal.length > this.before);
    // Не дождались — не ошибка: что пришло, сверит исполнитель кейса
    await WorldProcess.until(
      () => 'ответ',
      isAnswered,
      hint?.ms ?? ANSWER_MS,
    ).catch(() => {});
    for (let seen = -1; seen !== api.journal.length || !this.isTaken(); ) {
      seen = api.journal.length;
      await Bun.sleep(QUIET_MS);
    }
  }

  /** Очередь разобрана; разбирать её больше некому — ошибка. */
  private isTaken(): boolean {
    if (this.telegram.pending === 0) return true;
    const { bot } = this.world;
    if (!bot.isRunning) throw new Error(`бот вышел\n${bot.tail()}`);
    return false;
  }

  async close(): Promise<void> {
    await this.world.stopBot();
  }
}
