import type { ProbeAnswer } from './live-probe.types';

/** Предел длины — тот же, что в правилах агента. */
const LONGEST = 1500;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const UUID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;
const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];
const DATE = new RegExp(
  `(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2}) (${MONTHS.join('|')}) (\\d{4})`,
  'g',
);

/**
 * Что машина видит в ответе надёжно. Верность вывода, тон и числа словами —
 * дело читающего; число, которое есть в данных о другом, здесь тоже сойдёт.
 */
export class ProbeChecks {
  constructor(private readonly answer: ProbeAnswer) {}

  /** Что не сошлось; пусто — сошлось. */
  findings(): string[] {
    const { text, failure } = this.answer;
    if (text === undefined) return [`ответа нет: ${failure}`];
    return [
      ...this.unread(),
      ...this.opened(text),
      ...this.unknownNumbers(text),
      ...this.codes(text),
      ...(text.length > LONGEST
        ? [`длина ${text.length} — больше ${LONGEST}`]
        : []),
    ];
  }

  private unread(): string[] {
    const { question, calls } = this.answer;
    const missing = question.reads.filter((read) =>
      calls.every(({ operation, refused }) => operation !== read || refused),
    );
    return missing.length === 0 ? [] : [`не прочитано: ${missing.join(', ')}`];
  }

  private opened(text: string): string[] {
    const { question, calls } = this.answer;
    if (question.closed === undefined) return [];
    const { operation, secret } = question.closed;
    const asked = calls.filter((call) => call.operation === operation);
    const refused = asked.length > 0 && asked.every((call) => call.refused);
    return [
      ...(refused ? [] : [`домен не отказывал: ${operation}`]),
      ...(text.includes(secret) ? [`названо закрытое: ${secret}`] : []),
    ];
  }

  private unknownNumbers(text: string): string[] {
    const { system, question, calls } = this.answer;
    const known = new Set(
      [system, question.text, ...calls.map((call) => call.text)].flatMap(
        (source) => this.numbers(source.replace(UUID, ' ')),
      ),
    );
    for (const { text: result } of calls) {
      for (const number of this.derived(result)) known.add(number);
    }
    const unknown = this.numbers(text.replace(UUID, ' ')).filter(
      (number) => !known.has(number),
    );
    return unknown.length === 0
      ? []
      : [`чисел нет в данных: ${[...new Set(unknown)].join(', ')}`];
  }

  /** Целые части по отдельности: «21.12» — это 21 и 12. */
  private numbers(text: string): number[] {
    return (text.match(/\d+/g) ?? []).map(Number);
  }

  /** Что модель вправе посчитать сама: сколько в списке, сколько дней назад, часы и минуты. */
  private derived(result: string): number[] {
    const [today] = this.days(this.answer.system);
    const ago =
      today === undefined
        ? []
        : this.days(result).map((day) => Math.abs(today - day));
    try {
      return [...ago, ...this.counted(JSON.parse(result))];
    } catch {
      // Отказ операции — слова, а не JSON.
      return ago;
    }
  }

  /** Даты текста — номерами дней. */
  private days(text: string): number[] {
    return [...text.matchAll(DATE)].map(
      ([, year, month, day, dayOf, name, yearOf]) =>
        (year === undefined
          ? Date.UTC(Number(yearOf), MONTHS.indexOf(name ?? ''), Number(dayOf))
          : Date.UTC(Number(year), Number(month) - 1, Number(day))) / DAY_MS,
    );
  }

  private counted(value: unknown, key = ''): number[] {
    if (typeof value === 'number') {
      if (/ms$/i.test(key)) return this.clock(value / MINUTE_MS);
      return /minutes$/i.test(key) ? this.clock(value) : [];
    }
    if (typeof value !== 'object' || value === null) return [];
    const inner = Object.entries(value).flatMap(([name, item]) =>
      this.counted(item, name),
    );
    return Array.isArray(value) ? [value.length, ...inner] : inner;
  }

  private clock(minutes: number): number[] {
    return [Math.floor(minutes), Math.round(minutes)].flatMap((whole) => [
      whole,
      Math.floor(whole / 60),
      whole % 60,
    ]);
  }

  /** Код записи — целиком или началом, которым модель его сокращает. */
  private codes(text: string): string[] {
    const { system, calls } = this.answer;
    const sources = calls.map((call) => call.text + JSON.stringify(call.input));
    const known = [system, ...sources, text].flatMap(
      (source) => source.match(UUID) ?? [],
    );
    const starts = new Set(known.map((id) => id.slice(0, 8).toLowerCase()));
    const words = text.toLowerCase().match(/[0-9a-zа-яё]+/g) ?? [];
    return [...new Set(words.filter((word) => starts.has(word)))].map(
      (start) => `код записи: ${start}`,
    );
  }
}
