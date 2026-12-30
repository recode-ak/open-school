import * as v from 'valibot';

const Line = v.pipe(v.string(), v.nonEmpty());

const asks = {
  question: v.pipe(Line, v.description('Текст вопроса')),
  questionCode: v.pipe(
    Line,
    v.description('Код вопроса: один в пуле, на него ссылаются условия'),
  ),
  condition: v.pipe(
    v.optional(
      v.object({
        questionCode: Line,
        answerCodes: v.pipe(v.array(Line), v.minLength(1)),
      }),
    ),
    v.description(
      'Показан, если на вопрос выше выбран хотя бы один из вариантов; нет — всегда',
    ),
  ),
};

/** Вопросы анкеты курса с её словами — как они лежат в `course.json`. */
export const CourseQuestionPoolSchema = v.object({
  inviteText: v.pipe(v.optional(Line), v.description('Над первым вопросом')),
  completionText: v.pipe(v.optional(Line), v.description('После «Готово»')),
  questions: v.pipe(
    v.array(
      v.variant('type', [
        v.object({ ...asks, type: v.literal('text') }),
        v.object({
          ...asks,
          type: v.literal('choice'),
          multiple: v.pipe(
            v.boolean(),
            v.description('Можно выбрать несколько вариантов'),
          ),
          answers: v.pipe(
            v.array(
              v.object({
                answer: v.pipe(Line, v.description('Вариант')),
                answerCode: v.pipe(Line, v.description('Код варианта')),
                withText: v.pipe(
                  v.optional(v.boolean()),
                  v.description('К варианту просят уточнение словами'),
                ),
              }),
            ),
            v.minLength(1),
          ),
        }),
      ]),
    ),
    v.minLength(1),
    v.description('По порядку показа'),
  ),
});

export type CourseQuestionPool = v.InferOutput<typeof CourseQuestionPoolSchema>;
