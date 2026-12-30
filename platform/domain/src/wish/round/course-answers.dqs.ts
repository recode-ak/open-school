import type {
  AnsweredQuestionVo,
  CourseAnswersView,
  SpokenAnswer,
} from './course-answers.types';
import { COURSE_ROUND_OCCASION } from './course-round.const';

/**
 * DQS: сказанное о человеке (`listPersonAnswers`) → последняя законченная анкета
 * одного из курсов. Только читает. Порядок — polis: новые сверху; брошенных
 * анкет и черновиков там нет, а стёртая есть — без ответов и с днём.
 *
 * @see ./course-answers.dqs.test.ts
 */
export class CourseAnswersDqs {
  constructor(private readonly items: readonly SpokenAnswer[]) {}

  latest(courseIds: readonly string[]): CourseAnswersView | undefined {
    const found = this.items.find(
      ({ self, occasion: { kind, key } }) =>
        self && kind === COURSE_ROUND_OCCASION.kind && courseIds.includes(key),
    );
    return (
      found && {
        questionnaireId: found.askedId,
        courseId: found.occasion.key,
        completedAt: found.finishedAt,
        answers: found.said.map(CourseAnswersDqs.answerOf),
        ...(found.erasedAt !== undefined && { erasedAt: found.erasedAt }),
      }
    );
  }

  private static answerOf({
    text: question,
    options = [],
    words,
  }: SpokenAnswer['said'][number]): AnsweredQuestionVo {
    const clarified = options.flatMap(({ clarify }) => clarify ?? []);
    const text = words ?? clarified.join('; ');
    return {
      ...{ question, choices: options.map(({ label }) => label) },
      ...(text !== '' && { text }),
    };
  }
}
