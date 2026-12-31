import type { BotApiSide } from '../full-world/full-world.types';
import type { CallCounts } from './rehearsal.types';

/** Методы, после которых у человека новое сообщение. */
const MESSAGE = /^(send(?!ChatAction$)|copyMessage|forwardMessage)/;

/** Считает вызовы бота к Telegram; отвечает на них `api`. */
export class BotCalls {
  private readonly methods = new Map<string, number>();
  private readonly people = new Set<number>();
  private toPeople = 0;
  private toGroups = 0;
  /** Контрольные чаты: их вызовы в счёт не идут. */
  private readonly watched = new Map<number, string[]>();

  /** `keep` — куда уходит вызов целиком, строкой. */
  constructor(
    private readonly api: BotApiSide,
    private readonly keep: (line: string) => void,
  ) {}

  readonly side: BotApiSide = (method, params) => {
    this.keep(`${JSON.stringify({ method, ...params })}\n`);
    this.note(method, params);
    return this.api(method, params);
  };

  /** С этого мига чат `chat` — контрольный; ответ — что бот в него сказал. */
  watch(chat: number): () => readonly string[] {
    const texts: string[] = [];
    this.watched.set(chat, texts);
    return () => texts;
  }

  counts(): CallCounts {
    const { toPeople, toGroups, people } = this;
    const methods = Object.fromEntries(this.methods);
    return { methods, toPeople, people: people.size, toGroups };
  }

  private note(method: string, params: Record<string, unknown>): void {
    const chat = Number(params.chat_id);
    const watched = this.watched.get(chat);
    if (watched !== undefined) {
      if (MESSAGE.test(method)) watched.push(String(params.text));
      return;
    }
    this.methods.set(method, (this.methods.get(method) ?? 0) + 1);
    if (!MESSAGE.test(method)) return;
    if (chat > 0) {
      this.toPeople += 1;
      this.people.add(chat);
    } else this.toGroups += 1;
  }
}
