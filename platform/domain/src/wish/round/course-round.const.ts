/** Повод круга: анкета желающего на курс; ключ повода — курс. Подпись видят люди в polis. */
export const COURSE_ROUND_OCCASION = {
  kind: 'course-wish',
  label: 'Анкета курса',
} as const;

/** Вид задачи, которой человека зовут закончить анкету. */
export const COURSE_ROUND_TASK_KIND = 'wish.questionnaire';

/** Лист в круге один. */
export const COURSE_ROUND_SHEET = 'course';

/**
 * Часть в листе одна: условие показа видит только вопросы своей части, а
 * ветки анкеты смотрят на вопрос, который был раньше.
 */
export const COURSE_ROUND_PART = 'answers';
