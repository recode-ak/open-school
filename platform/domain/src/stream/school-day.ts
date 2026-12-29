import type { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HOUR_MS = 3_600_000;
/** Наибольшее смещение зоны от UTC (UTC+14…UTC−12), часов: окно поиска дня. */
const MAX_OFFSET_HOURS = 14;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DAY_MS = 24 * HOUR_MS;
const WEEK_DAYS = 7;
/** 1970-01-01 — четверг: дней от понедельника его недели (сдвиг номера недели). */
const EPOCH_DAY_FROM_MONDAY = 3;

/** Високосный год по григорианскому календарю. */
function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** Длина месяца в днях; `undefined` — такого месяца нет. */
function daysInMonth(year: number, month: number): number | undefined {
  if (month < 1 || month > 12) return undefined;
  if (month === 2 && isLeapYear(year)) return 29;
  return MONTH_DAYS[month - 1];
}

/** Части настоящего календарного дня; `undefined` — не `ГГГГ-ММ-ДД` или такого дня нет. */
function dayParts(
  day: string,
): { year: number; month: number; date: number } | undefined {
  const m = DAY_RE.exec(day);
  if (!m) return undefined;
  const [, year, month, date] = m;
  const parts = {
    year: Number(year),
    month: Number(month),
    date: Number(date),
  };
  const last = daysInMonth(parts.year, parts.month);
  if (last === undefined || parts.date < 1 || parts.date > last) {
    return undefined;
  }
  return parts;
}

/**
 * День `ГГГГ-ММ-ДД` через `days` календарных дней — арифметика по UTC-полуночи
 * (переходы месяца и года, високосный февраль — самим `Date`). Вход не день —
 * как есть: `dayOf` всегда отдаёт настоящий день.
 */
function shiftDay(day: string, days: number): string {
  const parts = dayParts(day);
  if (parts === undefined) return day;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.date + days))
    .toISOString()
    .slice(0, 'YYYY-MM-DD'.length);
}

/**
 * День `ГГГГ-ММ-ДД` через `months` календарных месяцев: арифметика по
 * году-месяцу, несуществующее число месяца подрезается до последнего
 * (31 августа + 6 месяцев = 28/29 февраля). Вход не день — как есть.
 */
function shiftMonths(day: string, months: number): string {
  const parts = dayParts(day);
  if (parts === undefined) return day;
  const total = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  const last = daysInMonth(year, month);
  if (last === undefined) return day;
  const date = Math.min(parts.date, last);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(date)}`;
}

/**
 * День школы: пара «календарный день ↔ момент» в зоне школы. День задаёт
 * человек на экране, а зону знает только домен — иначе у человека восточнее
 * школы день съезжал бы. Часов не читает: «сегодня» получает аргументом
 * `at` (DOM-14).
 */
export class SchoolDay {
  private readonly zone: LocalZone;

  constructor(zone: LocalZone) {
    this.zone = zone;
  }

  /**
   * Первый существующий момент дня в зоне школы; `undefined` — строки не день
   * `ГГГГ-ММ-ДД` или такого дня в зоне нет. Круг: `dayOf(startOf(day))` — тот
   * же день. Где переход на летнее время пропускает полночь (America/Santiago,
   * America/Havana, Asia/Beirut), начало дня — момент перевода.
   */
  startOf(day: string): Timestamp | undefined {
    const parts = dayParts(day);
    if (parts === undefined) return undefined;
    const midnight = this.zone.parseLocal(day);
    if (midnight !== undefined) return midnight;
    return this.firstMomentOf(
      day,
      Date.UTC(parts.year, parts.month - 1, parts.date),
    );
  }

  /**
   * Момент, когда в дне школы наступает `hour` часов. По местным часам, а не
   * «начало дня плюс часы»: в день перевода часов сутки короче или длиннее.
   */
  hourOf(day: string, hour: number): Timestamp {
    const at = this.zone.parseLocal(
      `${day}T${String(hour).padStart(2, '0')}:00`,
    );
    // Час задаёт код, день — `dayOf`: такого часа нет только при дефекте.
    if (at === undefined) {
      throw new Error(`SchoolDay: в дне ${day} нет часа ${hour}`);
    }
    return at;
  }

  /** День школы, в который попадает момент. */
  dayOf(at: Timestamp): string {
    return this.zone.formatInput(at).slice(0, 'YYYY-MM-DD'.length);
  }

  /**
   * Последний день школы перед моментом `end` — концом срока, который
   * наступает в начале следующего дня (`startOfDayAfter`): пауза «по 14 июня»
   * кончается в 00:00 15 июня. Одно правило для чтений и ответов операций.
   */
  lastDayBefore(end: Timestamp): string {
    return this.dayOf(end - 1);
  }

  /**
   * Номер дня школы, в который попадает момент: число суток от 1970-01-01
   * до этого дня. Соседние дни — соседние номера; ключ для счёта «дней
   * занятий» и расстояния в днях.
   */
  dayNumber(at: Timestamp): number {
    const parts = dayParts(this.dayOf(at));
    // `dayOf` всегда отдаёт настоящий день: иначе — дефект зоны, ошибка сборки.
    if (parts === undefined) {
      throw new Error(`SchoolDay: зона дала не день для момента ${at}`);
    }
    return Date.UTC(parts.year, parts.month - 1, parts.date) / DAY_MS;
  }

  /**
   * Номер недели школы, в которую попадает момент: неделя — с понедельника
   * по воскресенье дня школы, соседние недели — соседние номера.
   */
  weekNumber(at: Timestamp): number {
    return Math.floor((this.dayNumber(at) + EPOCH_DAY_FROM_MONDAY) / WEEK_DAYS);
  }

  /** Начало понедельника недели школы, в которую попадает момент. */
  startOfWeek(at: Timestamp): Timestamp {
    const passed = (this.dayNumber(at) + EPOCH_DAY_FROM_MONDAY) % WEEK_DAYS;
    return this.startOfDayAfter(at, -passed);
  }

  /**
   * Начало дня школы через `days` календарных дней после дня момента:
   * срок жизни темы переводится в готовый момент удаления. День считает
   * зона школы, а не UTC: 20:00 UTC у школы восточнее — уже следующий день.
   */
  startOfDayAfter(at: Timestamp, days: number): Timestamp {
    const day = this.dayOf(at);
    const target = shiftDay(day, days);
    const start = this.startOf(target);
    // День получен сдвигом настоящего дня, а не вводом человека: в зоне его нет
    // только при дефекте зоны (смещение больше окна поиска) — ошибка сборки.
    if (start === undefined) {
      throw new Error(`SchoolDay: зона не знает дня ${target}`);
    }
    return start;
  }

  /**
   * Начало дня школы через `months` календарных месяцев после дня момента
   * срок пересмотра выпускника переводится в готовый момент. Месяцы
   * календарные, не 30-дневные: 31 августа + 6 месяцев — конец февраля.
   * `months` — положительное целое, иначе ошибка сборки (как для неизвестного дня).
   */
  startOfDayAfterMonths(at: Timestamp, months: number): Timestamp {
    if (!Number.isInteger(months) || months < 1) {
      throw new Error(`SchoolDay: срок ${months} — не положительное целое`);
    }
    const target = shiftMonths(this.dayOf(at), months);
    const start = this.startOf(target);
    // День получен сдвигом настоящего дня: в зоне его нет только при дефекте
    // зоны (смещение больше окна поиска) — ошибка сборки.
    if (start === undefined) {
      throw new Error(`SchoolDay: зона не знает дня ${target}`);
    }
    return start;
  }

  /**
   * Первый момент дня, у которого нет местной полуночи: `dayOf` не убывает по
   * моменту, поэтому двоичный поиск в окне наибольших смещений зоны.
   */
  private firstMomentOf(
    day: string,
    utcMidnight: Timestamp,
  ): Timestamp | undefined {
    const window = MAX_OFFSET_HOURS * HOUR_MS;
    let lo = utcMidnight - window;
    let hi = utcMidnight + window;
    if (this.dayOf(hi) !== day) return undefined;
    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (this.dayOf(mid) >= day) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }
}
