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

const Code = v.pipe(v.string(), v.description('Код вопроса'));

/** Вопрос, на котором человек стоит, с прежним ответом на него. */
export const QuestionnaireQuestion = v.object({
  code: Code,
  kind: v.pipe(
    v.picklist(['single', 'multiple', 'text']),
    v.description('Один вариант, несколько или ответ словами'),
  ),
  text: v.pipe(v.string(), v.description('Текст вопроса')),
  options: v.pipe(
    v.array(
      v.object({
        code: v.pipe(v.string(), v.description('Код варианта')),
        label: v.pipe(v.string(), v.description('Подпись варианта')),
        withText: v.optional(
          v.pipe(v.boolean(), v.description('После выбора просят уточнение')),
        ),
      }),
    ),
    v.description('Варианты; у вопроса словами пусто'),
  ),
  index: v.pipe(v.number(), v.description('Который по счёту, с единицы')),
  total: v.pipe(
    v.number(),
    v.description('Сколько вопросов спрашивают сейчас'),
  ),
  answer: v.optional(
    v.pipe(
      v.object({
        codes: v.pipe(v.array(v.string()), v.description('Коды выбранного')),
        clarify: v.optional(
          v.pipe(
            v.record(v.string(), v.string()),
            v.description('Уточнения к выбранному по коду варианта'),
          ),
        ),
        words: v.optional(v.pipe(v.string(), v.description('Ответ словами'))),
      }),
      v.description('Прежний ответ; нет — ещё не отвечали'),
    ),
  ),
  clarifying: v.optional(
    v.pipe(v.boolean(), v.description('Выбор записан, ждём уточнение к нему')),
  ),
});

export type QuestionnaireQuestion = v.InferOutput<typeof QuestionnaireQuestion>;

/** Данные экрана «Анкета»: где человек стоит и что на этом месте видит. */
export const QuestionnaireData = v.object({
  status: v.pipe(
    v.picklist(['in_progress', 'ready', 'completed', 'abandoned']),
    v.description(
      'Отвечает; ответил на всё, но «Готово» не нажал; закончил; анкета закрыта без ответа',
    ),
  ),
  intro: v.optional(
    v.pipe(
      v.boolean(),
      v.description('Приглашение перед первым вопросом (параметр intro)'),
    ),
  ),
  inviteText: v.optional(
    v.pipe(v.string(), v.description('Слова курса над первым вопросом')),
  ),
  completionText: v.optional(
    v.pipe(v.string(), v.description('Слова курса после «Готово»')),
  ),
  question: v.optional(QuestionnaireQuestion),
  previous: v.optional(
    v.pipe(Code, v.description('Вопрос перед этим; нет — это первый')),
  ),
  next: v.optional(
    v.pipe(Code, v.description('Вопрос за этим; нет — это последний')),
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
    v.minValue(0),
    v.description('Сколько вопросов осталось, на которые ещё нет ответа'),
  ),
  course: v.optional(
    v.pipe(
      v.string(),
      v.description('Название курса анкеты; нет — его не прочитали'),
    ),
  ),
};

/**
 * Подтверждение «⏹ Прервать анкету» — одно на экран «Анкета» и карточку задачи
 * «Завершить анкету» в «На мне».
 */
export const QUESTIONNAIRE_ABANDON_CONFIRM = {
  label: 'Прервать анкету?',
  description:
    'Желание пройти курс не будет записано. «Нет» — ответы останутся, продолжишь с того же места.',
} as const;

/**
 * Слова анкеты, общие для напоминания «анкета не закончена» и задачи «Завершить
 * анкету» в «На мне» (вклад модуля анкет): название анкеты курса и
 * подпись строки курса.
 */
export const QUESTIONNAIRE_WORDS = {
  /** Название анкеты по курсу: «Анкета по курсу «…»». */
  ofCourse: (course: string): string => `Анкета по курсу «${course}»`,
  /** Кто и когда прочтёт ответы — один раз, до первого вопроса, вслед за словами курса. */
  readers:
    'Когда нажмёшь «Готово», ответы увидят организаторы школы и ментор, к которому попросишься. Пиши как есть, так им проще тебе помочь.',
  /** Подпись строки курса анкеты. */
  course: '📚 Курс:',
} as const;
