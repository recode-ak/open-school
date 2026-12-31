import type { TrialQuestion, TrialSaid } from './rehearsal.types';

/** Слова, которыми отвечает репетиция: видно, что писал не человек. */
export const TRIAL_WORDS = 'Репетиция переноса: пробный ответ.';

/** Столько вариантов выбирают там, где можно несколько. */
const MANY = 2;

type Option = NonNullable<TrialQuestion['options']>[number];

/**
 * Пробный ответ на любой вопрос круга. Вопросов и кодов не знает, берёт их из
 * листа и ведёт самым полным путём: побольше вопросов и уточнений.
 *
 * @see ./trial-answer.test.ts
 */
export class TrialAnswer {
  constructor(private readonly all: readonly TrialQuestion[]) {}

  to(question: TrialQuestion): TrialSaid {
    if (question.kind === 'words') return { words: TRIAL_WORDS };
    const picked = this.pick(question);
    const clarified = picked.filter(({ clarify }) => clarify);
    return {
      options: picked.map(({ code }) => code),
      ...(clarified.length > 0 && {
        clarify: Object.fromEntries(
          clarified.map(({ code }) => [code, TRIAL_WORDS]),
        ),
      }),
    };
  }

  private pick({
    code,
    options = [],
    max = 1,
  }: TrialQuestion): readonly Option[] {
    if (max > 1) return options.slice(-Math.min(max, MANY));
    // Сортировка устойчива: при равенстве остаётся первый
    return options
      .toSorted(
        (a, b) =>
          this.opens(code, b) - this.opens(code, a) ||
          Number(!!b.clarify) - Number(!!a.clarify),
      )
      .slice(0, 1);
  }

  /** Сколько вопросов покажут, если выбрать этот вариант. */
  private opens(question: string, option: Option): number {
    return this.all.filter(({ showIf = [] }) =>
      showIf.some(
        (when) =>
          when.question === question && when.options.includes(option.code),
      ),
    ).length;
  }
}
