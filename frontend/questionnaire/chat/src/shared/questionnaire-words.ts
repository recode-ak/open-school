/**
 * Слова анкеты, общие с карточкой дела «Завершить анкету» в «Моих задачах»
 * модуля `tasks`: название анкеты курса (вход `public.ts`, D-OS-20).
 */
export const QUESTIONNAIRE_WORDS = {
  /** Название анкеты по курсу: «Анкета по курсу «…»». */
  ofCourse: (course: string): string => `Анкета по курсу «${course}»`,
} as const;
