import type { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { InputOf } from 'dmg-core';
import { COURSE_QUESTIONNAIRE_TASK_KINDS } from './course-questionnaire-tasks.const';
import {
  COURSE_ROUND_OCCASION,
  COURSE_ROUND_PART,
  COURSE_ROUND_SHEET,
} from './course-round.const';
import type { CourseQuestion, CourseRoundAbout } from './course-round.types';

type Input = InputOf<typeof OpenRoundUcDef>;
type Question = Input['sheets'][number]['parts'][number]['questions'][number];

/**
 * Круг анкеты желающего на курс — вход `openRound`: спрошен он один, о себе, без
 * срока. Ответы персональные: кому их показать, решает школа, а не polis
 * (D-OS-32), и пометить круг можно, только открывая его. Порядок, коды и ветки
 * вопросов — из пула; ответить надо на все, что на пути. Задача лежит в полисе
 * школы, и текст видят все: в нём нет ни имени, ни курса.
 *
 * @see ./course-round.test.ts
 */
export class CourseRound {
  constructor(private readonly about: CourseRoundAbout) {}

  input(): Input {
    const { roundId, askedId, polisId, personId, courseId } = this.about;
    return {
      ...{ roundId, polisId },
      occasion: { ...COURSE_ROUND_OCCASION, key: courseId },
      ...{ refs: { courseId }, personal: true },
      sheets: [
        {
          code: COURSE_ROUND_SHEET,
          parts: [
            {
              ...{ code: COURSE_ROUND_PART, about: 'self' },
              questions: this.about.questions.map(CourseRound.questionOf),
            },
          ],
        },
      ],
      asked: [
        {
          ...{ askedId, personId, sheet: COURSE_ROUND_SHEET },
          task: {
            kind: COURSE_QUESTIONNAIRE_TASK_KINDS.questionnaire,
            text: 'Завершить анкету',
            refs: { roundId, askedId, courseId },
          },
        },
      ],
    };
  }

  private static questionOf(asks: CourseQuestion): Question {
    const { questionCode: code, question: text, condition } = asks;
    return {
      ...{ code, text, required: true },
      ...(asks.type === 'text'
        ? { kind: 'words' }
        : { kind: 'choice', ...CourseRound.choiceOf(asks) }),
      ...(condition && {
        showIf: [
          {
            question: condition.questionCode,
            options: [...condition.answerCodes],
          },
        ],
      }),
    };
  }

  /** `max` не назван — polis примет один вариант. */
  private static choiceOf({
    multiple,
    answers,
  }: Extract<CourseQuestion, { type: 'choice' }>): Pick<
    Question,
    'options' | 'max'
  > {
    return {
      options: answers.map(({ answer, answerCode, withText }) => ({
        ...{ code: answerCode, label: answer },
        ...(withText && { clarify: true }),
      })),
      ...(multiple && { max: answers.length }),
    };
  }
}
