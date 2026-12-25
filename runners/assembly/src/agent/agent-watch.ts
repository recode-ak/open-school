import { AdminWords } from './admin-words';
import { AGENT_LOG } from './agent-log';
import { type AgentWatchSpec, BALANCE_LEVELS } from './agent-usage.types';

const HOUR_MS = 3_600_000;
const WEEK_MS = 7 * 24 * HOUR_MS;

/**
 * Раз в час и при старте смотрит баланс поставщика и срок отчёта. О каждом
 * поводе администраторам — одно сообщение: отметка ставится, когда оно дошло
 * хотя бы одному, и переживает перезапуск; не дошло — повтор через час.
 */
export class AgentWatch {
  private timer: ReturnType<typeof setInterval> | undefined;
  private starting: Promise<void> | undefined;
  /** Идущая проверка: вторая разом отправила бы то же самое. */
  private going: Promise<void> | undefined;

  private readonly words: AdminWords;

  constructor(private readonly spec: AgentWatchSpec) {
    this.words = new AdminWords(spec.zone);
  }

  start(): void {
    const { notify, logger, everyMs = HOUR_MS } = this.spec;
    if (notify === undefined) {
      logger.warn(
        AGENT_LOG,
        'Администраторов нет: баланс DeepSeek и отчёт недели не проверяются',
      );
      this.starting = this.launched();
      return;
    }
    this.starting = this.launched().then(() => this.tick());
    this.timer = setInterval(() => void this.tick(), everyMs);
  }

  /** Новых проверок нет; идущую ждёт `settled()`. */
  stop(): void {
    clearInterval(this.timer);
  }

  async settled(): Promise<void> {
    await this.starting;
    await this.going;
  }

  /** Одна проверка; не бросает. */
  tick(): Promise<void> {
    this.going ??= this.check().finally(() => {
      this.going = undefined;
    });
    return this.going;
  }

  /** Неделя отчёта идёт от первого старта. */
  private async launched(): Promise<void> {
    const { file, clock } = this.spec;
    if ((await file.read((state) => state.launchedAt)) !== undefined) return;
    await file.change((state) => {
      state.launchedAt = clock();
    });
  }

  private async check(): Promise<void> {
    await this.attempt('баланс', () => this.checkBalance());
    await this.attempt('отчёт', () => this.checkReport());
  }

  private async attempt(what: string, run: () => Promise<void>) {
    try {
      await run();
    } catch (error) {
      this.spec.logger.error(AGENT_LOG, `Проверка сорвалась: ${what}`, {
        error: error instanceof Error ? error.name : typeof error,
      });
    }
  }

  private async checkBalance(): Promise<void> {
    const { file, balance } = this.spec;
    const now = await balance.read();
    if (now === undefined) return;
    const known = await file.read((state) => state.balance);
    if (now.level === known) return;
    // Стало хуже — сообщение, стало лучше — только новая отметка.
    const worse =
      BALANCE_LEVELS.indexOf(now.level) > BALANCE_LEVELS.indexOf(known);
    if (worse && !(await this.notified(this.words.balance(now)))) return;
    await file.change((state) => {
      state.balance = now.level;
    });
  }

  private async checkReport(): Promise<void> {
    const { file, clock, zone } = this.spec;
    const { launchedAt, reported, days } = await file.read((state) => state);
    const now = clock();
    if (launchedAt === undefined || now < launchedAt + WEEK_MS) return;
    if (!reported) {
      const text = this.words.report({
        days: Object.values(days),
        from: launchedAt,
        to: now,
      });
      if (!(await this.notified(text))) return;
    }
    const oldest = zone.dayOf(now - WEEK_MS);
    const old = Object.keys(days).filter((day) => day < oldest);
    if (reported && old.length === 0) return;
    await file.change((state) => {
      state.reported = true;
      for (const day of old) delete state.days[day];
    });
  }

  private async notified(text: string): Promise<boolean> {
    return (await this.spec.notify?.(text)) ?? false;
  }
}
