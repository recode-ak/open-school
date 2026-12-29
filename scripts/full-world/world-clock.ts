import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LocalZone, type TimeZoneVo } from '@o-scl/kernel';

const DAY = 86_400_000;

type Content = { readonly clockOffsetMs?: number };

/**
 * Общие часы процессов мира: сдвиг в файле. Процесс с `preload` и `env` видит
 * его и в `Date`, и в `setTimeout`. В живом мире файл — `world.json` бота: его
 * `/clock` двигает и сервисы.
 */
export class WorldClock {
  private readonly zone: LocalZone;
  private last: Content = {};

  constructor(
    readonly file: string,
    zone: TimeZoneVo,
  ) {
    this.zone = LocalZone.of(zone);
  }

  /** Что дописать к запуску `bun`. */
  get preload(): string[] {
    return ['--preload', join(import.meta.dir, 'world-clock.preload.ts')];
  }

  get env(): Record<string, string> {
    return { WORLD_CLOCK: this.file };
  }

  now(): number {
    return Date.now() + this.offset;
  }

  /** День школы по часам мира, `ГГГГ-ММ-ДД`. */
  day(): string {
    return this.zone.dayOf(this.now());
  }

  /** День и время школы по часам мира — для вывода. */
  text(): string {
    return `${this.day()} ${this.zone.formatTime(this.now())}`;
  }

  /** `ЧЧ:ММ` сегодня уже прошло. */
  isPast(time: string): boolean {
    const at = this.zone.parseLocal(`${this.day()}T${time}`);
    return at !== undefined && at < this.now();
  }

  /** Вперёд на `ms`. */
  by(ms: number): void {
    const next = `${this.file}.next`;
    this.last = { ...this.content(), clockOffsetMs: this.offset + ms };
    writeFileSync(next, `${JSON.stringify(this.last, null, 2)}\n`);
    renameSync(next, this.file);
  }

  /** Сколько до `ЧЧ:ММ` школьного дня через `days` суток от дня мира. */
  until(days: number, time: string): number {
    const day = this.zone.dayOf(this.now() + days * DAY);
    const at = this.zone.parseLocal(`${day}T${time}`);
    if (at === undefined || at < this.now()) {
      throw new Error(`Часы мира: ${day} ${time} — не вперёд`);
    }
    return at - this.now();
  }

  /** Сколько до `ЧЧ:ММ` ближайшего такого дня недели, 0 — воскресенье; не сегодня. */
  untilNext(weekday: number, time: string): number {
    const today = new Date(this.day()).getUTCDay();
    return this.until(((weekday - today + 6) % 7) + 1, time);
  }

  private get offset(): number {
    return this.content().clockOffsetMs ?? 0;
  }

  /** Бот пишет файл не разом: недописанный — прежнее содержимое. */
  private content(): Content {
    if (!existsSync(this.file)) return this.last;
    try {
      this.last = JSON.parse(readFileSync(this.file, 'utf8'));
    } catch {}
    return this.last;
  }
}
