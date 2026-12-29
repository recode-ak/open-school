import type { WordForms } from './counted-word.types';

const RULES = new Intl.PluralRules('ru');

/** Слово при числе: «1 урок», «3 урока», «8 уроков». */
export class CountedWord {
  constructor(private readonly forms: WordForms) {}

  of(count: number): string {
    return `${count} ${this.form(count)}`;
  }

  /** Только слово, без числа. */
  form(count: number): string {
    const rule = RULES.select(count);
    return rule === 'one' || rule === 'few'
      ? this.forms[rule]
      : this.forms.many;
  }
}
