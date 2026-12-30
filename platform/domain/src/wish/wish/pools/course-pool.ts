import * as v from 'valibot';
import coursePools from './course.json';
import {
  type CourseQuestionPool,
  CourseQuestionPoolSchema,
} from './course-question-pool';

/** Пулы по id курса; разбираются один раз, при загрузке модуля. */
const pools: Readonly<Record<string, CourseQuestionPool>> = v.parse(
  v.record(v.string(), CourseQuestionPoolSchema),
  coursePools,
);

/** Вопросы анкеты курса; нет — желание записывают сразу, без анкеты. */
export function findCoursePool(
  courseId: string,
): CourseQuestionPool | undefined {
  return pools[courseId];
}
