import type { MovedAnswer, MovedClosed } from './rounds-move.types';

type Lived = {
  readonly openedAt: number;
  readonly closed?: MovedClosed;
  readonly answers: readonly MovedAnswer[];
};
/** Что случилось с кругом и когда. */
type Step = { readonly what: string; readonly at: number };

/**
 * Времена круга идут по порядку: открытие, слово, «Готово», конец, выгрузка.
 * То же проверяет скрипт polis: здесь отказ виден до дня переноса.
 *
 * @see ./round-times.test.ts
 */
export class RoundTimes {
  /** Что стоит не на месте, без слов людей; пусто — годен. */
  readonly problems: readonly string[];

  constructor({ openedAt, closed, answers }: Lived, now: number) {
    const opened = { what: 'открытие', at: openedAt };
    const ended = [
      ...(closed ? [{ what: 'конец круга', at: closed.at }] : []),
      { what: 'выгрузка', at: now },
    ];
    const courses = answers.flatMap(({ said, finishedAt }) => {
      const finished =
        finishedAt === undefined ? [] : [{ what: '«Готово»', at: finishedAt }];
      return said.map(({ question, at }) => [
        ...[opened, { what: `ответ на ${question}`, at }],
        ...[...finished, ...ended],
      ]);
    });
    const found = [[opened, ...ended], ...courses].flatMap(RoundTimes.breaks);
    this.problems = [...new Set(found)];
  }

  private static breaks(steps: readonly Step[]): string[] {
    return steps.flatMap(({ what, at }, index) => {
      const before = steps[index - 1];
      return before && at < before.at
        ? [`${what} раньше, чем ${before.what}`]
        : [];
    });
  }
}
