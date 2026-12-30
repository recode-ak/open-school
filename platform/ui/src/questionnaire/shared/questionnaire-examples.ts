import type { QuestionnaireQuestion } from './questionnaire-data';

/** Идентификаторы и тексты примеров экрана и уведомлений анкеты (вымышленные). */
export const QUESTIONNAIRE_EXAMPLE_ID = '00000000-0000-4000-8000-0000000e0001';
export const COURSE_EXAMPLE_ID = '00000000-0000-4000-8000-0000000e0002';

/** Название курса в примерах. */
export const COURSE_EXAMPLE_TITLE = 'JavaScript с нуля';

/** Варианты одиночного вопроса. */
export const EXPERIENCE_OPTIONS = [
  { code: 'novice', label: 'Новичок' },
  { code: 'mid', label: 'Средний' },
  { code: 'pro', label: 'Опытный' },
];

/** Варианты множественного вопроса. */
export const TOPIC_OPTIONS = [
  { code: 'fe', label: 'Фронтенд' },
  { code: 'be', label: 'Бэкенд' },
  { code: 'ops', label: 'DevOps' },
];

/** Вариант «Другое»: после выбора просит уточнение текстом. */
const OTHER_OPTION = {
  code: 'other',
  label: 'Другое',
  withText: true,
} as const;

/** Варианты вопроса «Как ты узнал о школе?» с «Другое». */
export const HEARD_OTHER_OPTIONS = [
  { code: 'friends', label: 'Через знакомых' },
  { code: 'instagram', label: 'Инстаграм' },
  OTHER_OPTION,
];

/** Варианты множественного вопроса с «Другое». */
export const TOPIC_OTHER_OPTIONS = [...TOPIC_OPTIONS, OTHER_OPTION];

/** Восемь длинных вариантов: подпись у самого лимита кнопки Telegram (64 знака). */
export const LONG_OPTIONS = Array.from({ length: 8 }, (_, index) => ({
  code: `v${index + 1}`,
  label: `Вариант ${index + 1}: довольно длинный вариант ответа для проверки`,
}));

/** Длинный текст вопроса. */
export const LONG_QUESTION_TEXT =
  'Расскажи подробно, какие темы тебе больше всего интересны в программировании и почему именно они, какой у тебя опыт работы с ними и чему ты хотел бы научиться за время обучения на курсе, если выбирать из всего, что мы предлагаем';

type ExampleOption = QuestionnaireQuestion['options'][number];
type ExampleQuestionExtra = Partial<
  Pick<QuestionnaireQuestion, 'answer' | 'clarifying'>
>;

/** Сборщики примеров экрана «Анкета»: адрес, вопрос, строки отметок. */
export class QuestionnaireExamples {
  private constructor() {}

  /** Параметры адреса примера. */
  static params(
    extra: {
      at?: string;
      clarify?: boolean;
      intro?: boolean;
      picked?: string[];
    } = {},
  ) {
    return { questionnaireId: QUESTIONNAIRE_EXAMPLE_ID, ...extra };
  }

  /** Текущий вопрос примера: позиция `index` из `total`, прежний ответ и признаки — в `extra`. */
  static question(
    kind: 'single' | 'multiple' | 'text',
    text: string,
    options: ExampleOption[],
    position: { index: number; total: number } = { index: 1, total: 3 },
    extra: ExampleQuestionExtra = {},
  ) {
    return { code: 'q1', kind, text, options, ...position, ...extra };
  }

  /**
   * Строки вариантов примера с отметкой `chosen` — для `picks` и `marks`;
   * `clarified` — строка списка отмеченного варианта с уточнением.
   */
  static rows(
    options: readonly ExampleOption[] = TOPIC_OPTIONS,
    chosen: readonly string[] = [],
    clarified: Readonly<Record<string, string>> = {},
  ) {
    return options.map(({ code, label }) => ({
      code,
      label,
      line: clarified[code] ?? label,
      chosen: chosen.includes(code),
    }));
  }
}
