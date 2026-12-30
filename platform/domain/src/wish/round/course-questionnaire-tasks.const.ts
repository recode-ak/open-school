import { F } from 'dmg-core';
import * as v from 'valibot';

/** Задача «Завершить анкету» в «На мне»: виды — `kind` дела приложения в polis. */
export const COURSE_QUESTIONNAIRE_TASK_KINDS = {
  questionnaire: 'wish.questionnaire',
  /** Анкеты, перенесённые из прежнего модуля: дело завёл ещё он. */
  moved: 'questionnaire.complete',
} as const;

/**
 * Об анкете человек знает: «Хочу» нажал сам, а о молчании напоминает желание.
 * Поэтому дел этих видов нет в утренней сводке.
 */
export const COURSE_QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS: readonly string[] =
  Object.values(COURSE_QUESTIONNAIRE_TASK_KINDS);

/** И «Новой задачи» о только что начатой анкете не шлют. */
export const COURSE_QUESTIONNAIRE_QUIET_TASK_KINDS: readonly string[] = [
  COURSE_QUESTIONNAIRE_TASK_KINDS.questionnaire,
];

/** Что кладут в `refs` дела, по виду. */
export const CourseQuestionnaireTaskRefs = {
  questionnaire: v.object({
    roundId: F.uuid('круга анкеты'),
    askedId: F.uuid('анкеты: строка спрошенного'),
    courseId: F.uuid('курса анкеты'),
  }),
  moved: v.object({
    questionnaireId: F.uuid('анкеты'),
    courseId: v.pipe(
      v.optional(F.uuid('курса анкеты')),
      v.description('Курс; нет — в деле его не записали'),
    ),
  }),
} as const;
