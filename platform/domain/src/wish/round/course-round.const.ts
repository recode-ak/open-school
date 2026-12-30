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

/** Круг старше, а желания к нему нет — желание не записалось. */
export const COURSE_ROUND_ORPHAN_AFTER_MS = 60 * 60 * 1000;

/** Напомнить через сутки молчания и ещё раз — через неделю. */
export const COURSE_REMIND_AFTER_MS = 24 * 60 * 60 * 1000;
export const COURSE_REMIND_AGAIN_AFTER_MS = 7 * COURSE_REMIND_AFTER_MS;

/** Почему школа закрыла круг: читают в polis все, поэтому без лиц и курса. */
export const COURSE_ROUND_CLOSE_REASON = {
  abandoned: 'Анкету прервали',
  orphan: 'Анкета не понадобилась',
} as const;

/**
 * Очередь: анкету кончают и «Готово», и весть о том же, и задание — желание
 * меняет кто-то один.
 */
export const COURSE_ROUND_TURN = 'wish.round';
