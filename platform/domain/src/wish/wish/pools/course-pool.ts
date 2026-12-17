import type { QuestionnairePool } from '@o-scl/domain/questionnaire/contract';
import { QuestionnairePoolSchema } from '@o-scl/domain/questionnaire/contract';
import * as v from 'valibot';
import coursePools from './course.json';

const CoursePoolsSchema = v.record(v.string(), QuestionnairePoolSchema);

/**
 * Кто читает ответы анкеты курса — обещание рядом с правилом
 * (`WishPolicy.rules.canReadRequestQuestionnaire`): ментор потока, пока
 * заявка ждёт решения, и организаторы школы — понять спрос. Экрана спроса у
 * организатора пока нет (D-DEBT-54): до него ответы смотрят через данные.
 * Приглашение анкеты печатает строку абзацем `whyText`.
 */
export const COURSE_QUESTIONNAIRE_READERS =
  'Ответы увидят организаторы школы и ментор потока, когда будет решать твою заявку.';

/**
 * Пулы анкет желаний по courseId (валидация при загрузке модуля). Свой
 * `whyText` пулам курсов не задаётся: строка о читателе ответов — правило
 * желаний, а не содержание курса; пулы собираются один раз.
 */
const pools: Record<string, QuestionnairePool> = Object.fromEntries(
  Object.entries(v.parse(CoursePoolsSchema, coursePools)).map(
    ([courseId, pool]) => [
      courseId,
      { ...pool, whyText: COURSE_QUESTIONNAIRE_READERS },
    ],
  ),
);

/**
 * Пул анкеты желания курса.
 * Курс без пула фиксирует желание мгновенно (без анкеты).
 */
export function findCoursePool(
  courseId: string,
): QuestionnairePool | undefined {
  return pools[courseId];
}
