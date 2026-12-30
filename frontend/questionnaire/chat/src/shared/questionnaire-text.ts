import { QUESTIONNAIRE_WORDS, type QuestionnaireScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import {
  type FormattedText,
  type LengthUnit,
  TextBuilder,
  TextTrimmer,
} from 'dmg-ui/chat-ui';

type Data = DataOf<typeof QuestionnaireScreenDef>;
type Question = NonNullable<Data['question']>;

/** Запасная фраза приглашения: пул текста не дал. */
const INVITE_FALLBACK = 'Ответь на несколько вопросов.';

const SINGLE_HINT = 'Выбери один вариант — нажми или напиши номер.';
const MULTIPLE_HINT = 'Можно несколько — отметь номера и нажми «След.».';
const TEXT_HINT = 'Напиши ответ сообщением.';
const CLARIFY_FALLBACK = 'Уточни, что именно, — напиши сообщением.';
/** Ответы на все вопросы есть, но не отданы: «Готово» обратно не отжать. */
const READY_NOTE =
  'Ты ответил на все вопросы. Проверь и нажми «Готово» — после этого ответы уже не изменить.';
/** Закрытая анкета: судьба ответов и путь назад (новая анкета — с нуля). */
const ABANDONED_NOTE =
  'Желание пройти курс не записано. Захочешь — начни заново с карточки курса: ответы понадобятся снова.';

/** Предел показа прежнего текстового ответа, в единице мессенджера. */
const PREVIOUS_ANSWER_LIMIT = 200;

/**
 * Тексты экрана «Анкета» в беседе: приглашение, вопрос со списком вариантов
 * (`list` — блок выбора из списка набора показа) и подсказкой по виду ответа,
 * «Готово», итог, закрытая анкета. Состояние выбирают статус, параметр `intro` и вид
 * вопроса. Длинный прежний ответ режется целыми графемами в единице
 * мессенджера (`unit`).
 */
export class QuestionnaireText {
  private constructor() {}

  static of(data: Data, unit: LengthUnit, list = ''): FormattedText {
    const text = new TextBuilder();
    const { question } = data;
    if (data.status === 'in_progress' && data.intro === true) {
      text
        .bold('📋 Анкета')
        .paragraph()
        .text(data.inviteText ?? INVITE_FALLBACK)
        .paragraph()
        .text(QUESTIONNAIRE_WORDS.readers);
    } else if (data.status === 'in_progress' && question !== undefined) {
      text
        .bold(`Вопрос ${question.index} из ${question.total}`)
        .paragraph()
        .text(question.text);
      if (list !== '') text.paragraph().text(list);
      QuestionnaireText.addPreviousText(text, question, unit);
      text.paragraph().italic(QuestionnaireText.hint(question));
    } else if (data.status === 'ready') {
      text.bold('📋 Анкета').paragraph().text(READY_NOTE);
    } else if (data.status === 'completed') {
      text.bold('✅ Анкета завершена');
      if (data.completionText !== undefined) {
        text.paragraph().text(data.completionText);
      }
    } else {
      text.bold('⏹ Анкета прервана').paragraph().text(ABANDONED_NOTE);
    }
    return text.build();
  }

  /** Прежний ответ текстового вопроса, обрезанный. */
  private static addPreviousText(
    text: TextBuilder,
    question: Question,
    unit: LengthUnit,
  ): void {
    if (question.kind !== 'text' || question.answer?.words === undefined)
      return;
    text
      .paragraph()
      .text(
        `Твой прежний ответ: «${QuestionnaireText.cut(question.answer.words, PREVIOUS_ANSWER_LIMIT, unit)}»`,
      );
  }

  /** Приписка: шаг уточнения вытесняет приписку вида. */
  private static hint(question: Question): string {
    if (question.clarifying === true) {
      const asked = question.options.find(
        (option) =>
          option.withText === true &&
          question.answer?.codes.includes(option.code),
      );
      return asked === undefined
        ? CLARIFY_FALLBACK
        : `Ты выбрал «${asked.label}». ${CLARIFY_FALLBACK}`;
    }
    if (question.kind === 'multiple') return MULTIPLE_HINT;
    return question.kind === 'text' ? TEXT_HINT : SINGLE_HINT;
  }

  private static cut(value: string, max: number, unit: LengthUnit): string {
    return new TextTrimmer({ max, unit }).trimString(value);
  }
}
