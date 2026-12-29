import type { ChatStep } from 'dmg-ui/tg-bot/testing';
import { STREAM } from './main-path.world';
import type { Stage } from './stage';
import { WorldProcess } from './world-process';

/** Столько ждём, пока сделанное ботом появится в polis. */
const POLIS_MS = 15_000;
const NEWS_MS = 40_000;

/** Кнопки от меню до карточки потока. */
export const CARD = ['/start', '🏫 Школа', '📚 Потоки', STREAM.title] as const;

/**
 * Слова, из которых складываются пути мира: шаг в чате, часы, весть и сверка с
 * тем, что лежит в polis.
 */
export class PathSteps {
  constructor(
    readonly stage: Stage,
    private readonly say: (text: string) => void,
  ) {}

  /** Часть пути; сорвалась — ошибка начинается с её имени. */
  async part(title: string, act: () => Promise<void>): Promise<void> {
    this.say(title);
    try {
      await act();
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      throw new Error(`Сорвалось: ${title}\n${text}`, { cause: error });
    }
  }

  async walk(...steps: ChatStep[]): Promise<void> {
    for (const step of steps) await this.stage.walk.step(step);
  }

  /** Часы мира вперёд до `time` школьного дня через `days` суток. */
  clock(days: number, time: string): Promise<void> {
    const { walk, world } = this.stage;
    return this.walk({ clock: walk.clockStep(world.clock.until(days, time)) });
  }

  /** Часы мира вперёд на `minutes`. */
  later(minutes: number): Promise<void> {
    return this.walk({ clock: `+${BigInt(minutes)}m` });
  }

  /** Весть, которую шлёт не ответ на действие, а событие или задание. */
  async arrives(who: string, text: string, isNew = false): Promise<void> {
    const before = isNew ? this.count(who, text) : 0;
    await WorldProcess.until(
      () => `${who}: «${text}»; последнее: ${this.last(who)}`,
      () => this.count(who, text) > before,
      NEWS_MS,
    );
    this.say(`  ${who} получает «${text}»`);
  }

  /** Сколько сообщений с `text` у человека в чате. */
  count(who: string, text: string): number {
    const lines = this.stage.chats.person(who).lines();
    return lines.filter((it) => it.text.includes(text)).length;
  }

  /** Сообщений с `text` ровно столько, и новых за это время не пришло. */
  exactly(who: string, text: string, count: number): void {
    const seen = this.count(who, text);
    if (seen !== count) {
      throw new Error(`${who}: «${text}» — ${seen} раз, а ждали ${count}`);
    }
    this.say(`  у ${who} «${text}» — ${count}`);
  }

  /** Ждёт, пока в polis станет так; не стало — провал с последним увиденным. */
  async polis(
    what: string,
    probe: () => Promise<string | true>,
  ): Promise<void> {
    let last: string | true = '';
    await WorldProcess.until(
      () => `polis: ${what}; там: ${last}`,
      async () => {
        last = await probe();
        return last === true;
      },
      POLIS_MS,
    );
    this.say(`  polis: ${what}`);
  }

  /** Состоит ли человек в полисе потока; нет — кто там. */
  async isMember(personId: string): Promise<string | true> {
    const members = await this.stage.world.polis.members(STREAM.uuid);
    return members.includes(personId) || `состоят: ${members.join(', ')}`;
  }

  /** Открытых дел вида `kind` ровно столько; нет — какие есть. */
  async has(count: number, kind: string): Promise<string | true> {
    const tasks = await this.stage.world.polis.tasks(kind);
    return tasks.length === count || JSON.stringify(tasks);
  }

  private last(who: string): string {
    return this.stage.chats.person(who).lines().at(-1)?.text ?? 'пусто';
  }
}
