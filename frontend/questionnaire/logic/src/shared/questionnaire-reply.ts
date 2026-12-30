import type { QuestionnaireQuestion } from '@o-scl/ui';
import type { Said } from './questionnaire-steps.types';

/**
 * Ответ на вопрос, какой уйдёт в polis: он пишется целиком, поэтому уточнения к
 * оставшимся вариантам берутся из прежнего ответа.
 *
 * @see ./questionnaire-reply.test.ts
 */
export class QuestionnaireReply {
  constructor(private readonly asks: QuestionnaireQuestion) {}

  choice(options: string[]): Said {
    const kept = Object.entries(this.asks.answer?.clarify ?? {}).filter(
      ([code]) => options.includes(code),
    );
    return {
      options,
      ...(kept.length > 0 && { clarify: Object.fromEntries(kept) }),
    };
  }

  /** Слова: уточнение к выбранному, если его ждут, иначе ответ на вопрос. */
  words(text: string): Said {
    const asked = this.asks.clarifying && this.unclear(this.chosen());
    if (!asked) return { words: text };
    return {
      options: this.chosen(),
      clarify: { ...this.asks.answer?.clarify, [asked]: text },
    };
  }

  /** Вариант из выбранных, к которому просят уточнение. */
  unclear(options: readonly string[]): string | undefined {
    return this.asks.options.find(
      ({ code, withText }) => withText && options.includes(code),
    )?.code;
  }

  private chosen(): string[] {
    return this.asks.answer?.codes ?? [];
  }
}
