import { COURSE_ROUND_PART } from '@o-scl/domain/wish/contract';
import type { AnswerCourse, QuestionStep } from './questionnaire-steps.types';

/**
 * Вопросы анкеты, которые спрашивают сейчас, по порядку: ветки уже выбрал polis.
 * Отсюда — где человек стоит и куда ведут «Пред.» и «След.».
 *
 * @see ./questionnaire-steps.test.ts
 */
export class QuestionnaireSteps {
  readonly all: readonly QuestionStep[];

  constructor({ steps }: Pick<AnswerCourse, 'steps'>) {
    this.all = steps.flatMap(({ part, question: code, state, said }) =>
      part === COURSE_ROUND_PART && code !== undefined
        ? [{ code, state, said }]
        : [],
    );
  }

  /** Вопрос адреса, если его ещё спрашивают, иначе первый без ответа; отвечены все — нет. */
  current(at?: string): QuestionStep | undefined {
    return (
      this.all.find(({ code }) => code === at) ??
      this.all.find(({ state }) => state === 'empty' || state === 'partial')
    );
  }

  indexOf(code: string): number {
    return this.all.findIndex((step) => step.code === code);
  }

  before(code: string): string | undefined {
    return this.all[this.indexOf(code) - 1]?.code;
  }

  after(code: string): string | undefined {
    const index = this.indexOf(code);
    return index < 0 ? undefined : this.all[index + 1]?.code;
  }

  last(): string | undefined {
    return this.all.at(-1)?.code;
  }
}
