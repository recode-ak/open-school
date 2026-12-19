import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Виды задач модуля анкет в «Моих задачах» — `<модуль>.<имя>` (вход
 * `openTasks`/`closeTasks`). UI сверяет вид задачи с этим словарём.
 */
export const QUESTIONNAIRE_TASK_KINDS = {
  /** Начатая обычная анкета ждёт, когда респондент её завершит. */
  complete: 'questionnaire.complete',
} as const;

/**
 * Виды задач анкет со своей цепочкой касаний: «продолжить анкету» через 24 ч
 * и 7 сут простоя — в утреннюю сводку модуля задач не входят.
 */
export const QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS: readonly string[] = [
  QUESTIONNAIRE_TASK_KINDS.complete,
];

/** Курс анкеты в `refs`: id курса — uuid. */
const CourseId = F.uuid('курса анкеты');

/**
 * Форма `refs` задачи по виду: какие идентификаторы анкеты кладут в задачу.
 * Курс — из `ownerInfo.courseId` владельца анкеты; нет — поля нет. UI
 * разбирает ими `refs` прежде, чем дочитать карточку у анкет.
 */
export const QuestionnaireTaskRefs = {
  complete: v.object({
    questionnaireId: F.uuid('анкеты'),
    courseId: v.optional(CourseId),
  }),
} as const;
