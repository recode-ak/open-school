import { CountedWord } from './counted-word';
import type { WordForms } from './counted-word.types';

/** Числа словами до десяти: «три урока». Дальше — цифрами. */
const COUNT_WORDS = [
  'один',
  'два',
  'три',
  'четыре',
  'пять',
  'шесть',
  'семь',
  'восемь',
  'девять',
  'десять',
];

const ENDING = new CountedWord({ one: '', few: 'о', many: 'о' });

/**
 * Количество словами и глагол при нём — для записей в polis: «Закончено три
 * урока», «Закончен 21 урок». Слово — мужского рода: число с ним не склоняется.
 *
 * @see ./study-day/stream-day-report.test.ts
 */
export class SpelledCount {
  private readonly word: CountedWord;

  constructor(forms: WordForms) {
    this.word = new CountedWord(forms);
  }

  /** «три урока», «21 урок». */
  of(count: number): string {
    return `${COUNT_WORDS[count - 1] ?? count} ${this.word.form(count)}`;
  }

  /** Глагол при количестве: «Закончен» — «Закончено». */
  static verb(verb: 'Закончен' | 'Начат' | 'Сделан', count: number): string {
    return `${verb}${ENDING.form(count)}`;
  }
}
