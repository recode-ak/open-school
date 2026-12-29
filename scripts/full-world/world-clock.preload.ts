// `bun --preload` этого файла сдвигает `Date` и `setTimeout` процесса на
// `clockOffsetMs` из файла WORLD_CLOCK. Код процесса — как есть; `setInterval`
// остаётся настоящим. Перевод назад не поддержан: у мира его нет.
import { readFileSync } from 'node:fs';

const file = process.env.WORLD_CLOCK;
if (file === undefined) throw new Error('WORLD_CLOCK не задан');

const RealDate = Date;
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;

/** Файл читают и посреди чужой записи: недописанный — прежний сдвиг. */
const read = (before: number): number => {
  try {
    return Number(JSON.parse(readFileSync(file, 'utf8')).clockOffsetMs ?? 0);
  } catch {
    return before;
  }
};
let offset = read(0);
const now = () => RealDate.now() + offset;

globalThis.Date = new Proxy(RealDate, {
  construct: (target, args, self) =>
    Reflect.construct(target, args.length === 0 ? [now()] : args, self),
  apply: () => new RealDate(now()).toString(),
  get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
});

/** Таймер по часам мира: перевели вперёд за срок — срабатывает сразу. */
class WorldTimer {
  static readonly armed = new Set<WorldTimer>();
  private real: ReturnType<typeof setTimeout> | undefined;
  private referenced = true;
  private due: number;

  constructor(
    private readonly run: () => void,
    private readonly ms: number,
  ) {
    this.due = now() + ms;
    this.arm();
  }

  arm(): void {
    realClearTimeout(this.real);
    WorldTimer.armed.add(this);
    this.real = realSetTimeout(
      () => {
        WorldTimer.armed.delete(this);
        this.run();
      },
      Math.max(0, this.due - now()),
    );
    if (!this.referenced) this.real.unref();
  }

  clear(): void {
    realClearTimeout(this.real);
    WorldTimer.armed.delete(this);
  }

  refresh(): this {
    this.due = now() + this.ms;
    this.arm();
    return this;
  }

  unref(): this {
    this.referenced = false;
    this.real?.unref();
    return this;
  }

  ref(): this {
    this.referenced = true;
    this.real?.ref();
    return this;
  }

  hasRef(): boolean {
    return this.referenced;
  }
}

globalThis.setTimeout = Object.assign(
  (run: (...args: unknown[]) => void, ms = 0, ...args: unknown[]) =>
    new WorldTimer(() => run(...args), ms),
  realSetTimeout,
) as unknown as typeof setTimeout;
globalThis.clearTimeout = ((timer: unknown) =>
  timer instanceof WorldTimer
    ? timer.clear()
    : realClearTimeout(timer as never)) as typeof clearTimeout;

setInterval(() => {
  const next = read(offset);
  if (next === offset) return;
  offset = next;
  for (const timer of [...WorldTimer.armed]) timer.arm();
}, 50).unref();
