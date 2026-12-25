import { RespondentViewSchema } from '@o-scl/domain/questionnaire/contract';
import * as v from 'valibot';

/**
 * Строка варианта вопроса для выбора из списка (D-UI-159 `dmg-ui`): код,
 * подпись, строка списка (у отмеченного варианта с уточнением — с ним) и
 * отметка — прежний ответ или отметка адреса.
 */
export const OptionRow = v.object({
  code: v.pipe(v.string(), v.description('Код варианта ответа')),
  label: v.pipe(v.string(), v.description('Подпись варианта')),
  line: v.pipe(
    v.string(),
    v.description(
      'Строка списка: подпись, у отмеченного варианта с уточнением — «Подпись: «уточнение»»',
    ),
  ),
  chosen: v.pipe(
    v.boolean(),
    v.description(
      'Вариант отмечен: у одиночного — прежний ответ, у множественного — отметка адреса или прежний ответ',
    ),
  ),
});

const { kind, status, inviteText, whyText, completionText, question } =
  RespondentViewSchema.entries;

/**
 * Данные экрана «Анкета»: поля анкеты глазами респондента без предупреждения
 * отмены, признак приглашения стандартной анкеты и строки вариантов с
 * отметкой — одиночного вопроса (`picks`) и множественного (`marks`).
 */
export const QuestionnaireData = v.object({
  kind,
  status,
  inviteText,
  whyText,
  completionText,
  question,
  intro: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'Приглашение стандартной анкеты перед первым вопросом (параметр адреса intro)',
      ),
    ),
  ),
  picks: v.optional(
    v.pipe(
      v.array(OptionRow),
      v.description(
        'Строки вариантов одиночного вопроса; у других видов вопроса нет',
      ),
    ),
  ),
  marks: v.optional(
    v.pipe(
      v.array(OptionRow),
      v.description(
        'Строки отметок множественного вопроса; у других видов вопроса нет',
      ),
    ),
  ),
});

/** Поля данных напоминаний об анкете: сколько вопросов осталось и по какому курсу. */
export const ReminderFields = {
  remaining: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.description('Сколько вопросов осталось, считая текущий'),
  ),
  course: v.optional(
    v.pipe(
      v.string(),
      v.description('Название курса владельца анкеты; нет — анкета без курса'),
    ),
  ),
};

/**
 * Подтверждение «⏹ Прервать анкету» — одно на экран «Анкета» и карточку задачи
 * «Завершить анкету» в «Моих задачах».
 */
export const QUESTIONNAIRE_ABANDON_CONFIRM = {
  label: 'Прервать анкету?',
  description:
    'Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.',
} as const;

/**
 * Слова анкеты, общие для напоминания «анкета не закончена» и задачи «Завершить
 * анкету» в «Моих задачах» (вклад модуля анкет): название анкеты курса и
 * подпись строки курса.
 */
export const QUESTIONNAIRE_WORDS = {
  /** Название анкеты по курсу: «Анкета по курсу «…»». */
  ofCourse: (course: string): string => `Анкета по курсу «${course}»`,
  /** Подпись строки курса анкеты. */
  course: '📚 Курс:',
} as const;
