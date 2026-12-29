import type {
  BotChatLine,
  ChatCase,
  ChatStep,
  ChatText,
  TelegramWorld,
} from 'dmg-ui/tg-bot/testing';
import type { FullWorldNode, WorldHint } from './full-world-node';

const MINUTE = 60_000;
/** Ответ человеку и весть, которую шлёт задание. */
const ANSWER_MS = 6000;
const NEWS_MS = 40_000;

/**
 * Кейс живого прогона в мире процессов. Исполнитель `dmg-ui` сверяет чат сразу
 * после оседания, а здесь ответ идёт через сеть, — поэтому шаги подаются по
 * одному, и узел заранее знает, чего ждать.
 */
export class WorldWalk {
  constructor(
    private readonly world: TelegramWorld<unknown>,
    private readonly node: () => FullWorldNode,
    private readonly say: (text: string) => void,
  ) {}

  async run({ title, steps }: ChatCase): Promise<void> {
    this.say(`кейс «${title}»`);
    for (const [index, step] of steps.entries()) {
      await this.step(step, `«${title}», шаг ${index + 1} из ${steps.length}`);
    }
  }

  async step(step: ChatStep, title = 'шаг'): Promise<void> {
    const node = this.node();
    node.hints = this.hints(step);
    try {
      await this.world.walk({ title, version: 1, steps: [step] });
    } finally {
      node.hints = [];
    }
    this.say(`  ${WorldWalk.label(step)}`);
  }

  /** Часы мира вперёд на `ms`, до целой минуты вверх. */
  clockStep(ms: number): Extract<ChatStep, { clock: unknown }>['clock'] {
    return `+${BigInt(Math.ceil(ms / MINUTE))}m`;
  }

  private hints(step: ChatStep): (WorldHint | undefined)[] {
    const last = this.expected(step);
    if (step.path === undefined) return [last];
    const { who, path } = step;
    // После каждого нажатия ждём следующую кнопку, после последнего — ожидания
    return [
      ...path.slice(1).map((label) => ({
        seen: () => {
          const live = this.lines(who).findLast((it) => it.keyboard.length > 0);
          return live !== undefined && WorldWalk.hasButton(live, label);
        },
        ms: ANSWER_MS,
      })),
      last,
    ];
  }

  private expected(step: ChatStep): WorldHint | undefined {
    const to = step.to ?? step.who;
    if (to === undefined) return { seen: () => true, ms: 0 };
    const texts = [step.expect ?? [], step.until ?? []].flatMap(WorldWalk.list);
    const buttons = WorldWalk.list(step.expectBtn ?? []);
    if (texts.length + buttons.length === 0) return undefined;
    const before = new Map(
      this.lines(to).map((it) => [it.message_id, WorldWalk.seen(it)]),
    );
    return {
      seen: () => {
        const changed = this.lines(to).filter(
          (it) => before.get(it.message_id) !== WorldWalk.seen(it),
        );
        return (
          texts.every((text) => changed.some((it) => it.text.includes(text))) &&
          buttons.every((label) =>
            changed.some((it) => WorldWalk.hasButton(it, label)),
          )
        );
      },
      ms: step.until === undefined ? ANSWER_MS : NEWS_MS,
    };
  }

  private lines(who: string): readonly BotChatLine[] {
    return this.world.person(who).lines();
  }

  private static hasButton(line: BotChatLine, label: string): boolean {
    return line.keyboard
      .flat()
      .some((it) => WorldWalk.bare(it.text) === WorldWalk.bare(label));
  }

  /** Подпись без значка впереди: кейс его может не писать. */
  private static bare(label: string): string {
    return label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
  }

  private static seen({ text, keyboard }: BotChatLine): string {
    return JSON.stringify([text, keyboard]);
  }

  private static list(text: ChatText): readonly string[] {
    return typeof text === 'string' ? [text] : text;
  }

  private static label(step: ChatStep): string {
    if (step.clock !== undefined) return `часы ${step.clock}`;
    const { who, say, press, pressIn, path } = step;
    const act = say ?? press ?? (pressIn ?? path)?.join(' → ');
    return `${who}: ${act}`;
  }
}
