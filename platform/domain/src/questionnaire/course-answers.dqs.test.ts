import { describe, expect, it } from 'bun:test';
import { CourseAnswersDqs } from './course-answers.dqs';
import { QuestionnaireAr } from './questionnaire/questionnaire.ar';
import {
  COURSE,
  LIKERT_OWNER_INFO,
  stored,
  T0,
} from './questionnaire/questionnaire.fixture';

// Выбор анкеты курса для чтения ответов (А-2 брифа Ф3): курс анкеты —
// `ownerInfo.courseId` из списка, из подходящих — поздняя по `completedAt`.

const OTHER_COURSE = '8d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';
const FIRST = '00000000-0000-4000-8000-0000000000a1';
const SECOND = '00000000-0000-4000-8000-0000000000a2';

const completed = (
  uuid: string,
  ownerInfo: Record<string, unknown>,
  completedAt: number,
) =>
  QuestionnaireAr.restore(
    stored('completed', {
      uuid,
      ownerInfo,
      completedAt,
      answers: [{ questionCode: 'q1', answerCode: 'yes', answeredAt: T0 }],
    }),
  );

describe('CourseAnswersDqs.latest — анкета курса из списка, поздняя', () => {
  it('завершённая анкета курса из списка — её ответы', () => {
    const dqs = new CourseAnswersDqs([
      completed(FIRST, { courseId: COURSE }, T0 + 5),
    ]);
    expect(dqs.latest([COURSE])).toStrictEqual({
      questionnaireId: FIRST,
      courseId: COURSE,
      completedAt: T0 + 5,
      answers: [{ question: 'Вопрос q1', choices: ['Да'] }],
    });
  });

  it('две завершённые разных курсов списка — поздняя по completedAt, не по порядку', () => {
    const dqs = new CourseAnswersDqs([
      completed(FIRST, { courseId: OTHER_COURSE }, T0 + 9),
      completed(SECOND, { courseId: COURSE }, T0 + 3),
    ]);
    expect(dqs.latest([COURSE, OTHER_COURSE])?.questionnaireId).toBe(FIRST);
    expect(dqs.latest([COURSE])?.questionnaireId).toBe(SECOND);
  });

  it.each([
    ['курс не из списка', { courseId: OTHER_COURSE }],
    ['без courseId в ownerInfo (Лайкерт)', LIKERT_OWNER_INFO],
  ])('%s — анкеты нет', (_, ownerInfo) => {
    const dqs = new CourseAnswersDqs([completed(FIRST, ownerInfo, T0)]);
    expect(dqs.latest([COURSE])).toBeUndefined();
  });

  it('незавершённая анкета курса из списка — анкеты нет', () => {
    const dqs = new CourseAnswersDqs([
      QuestionnaireAr.restore(
        stored('in_progress', { uuid: FIRST, ownerInfo: { courseId: COURSE } }),
      ),
    ]);
    expect(dqs.latest([COURSE])).toBeUndefined();
  });

  it('анкет нет — анкеты нет', () => {
    expect(new CourseAnswersDqs([]).latest([COURSE])).toBeUndefined();
  });
});
