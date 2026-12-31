import {
  AnswerErrors,
  GetMyAnswerUcDef,
  RoundErrors,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  AbandonCourseQuestionnaireUcDef,
  FinishCourseQuestionnaireUcDef,
  WishErrors,
} from '@o-scl/domain/wish/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_NOW, NOT_NOW_CATCHES } from '../../not-now';
import {
  QUESTIONNAIRE_ABANDON_CONFIRM,
  QuestionnaireData,
} from '../shared/questionnaire-data';
import {
  EXPERIENCE_OPTIONS,
  HEARD_OTHER_OPTIONS,
  LONG_OPTIONS,
  LONG_QUESTION_TEXT,
  QuestionnaireExamples,
  TOPIC_OPTIONS,
  TOPIC_OTHER_OPTIONS,
} from '../shared/questionnaire-examples';

const inProgress = { status: 'in_progress' } as const;

/** Предел слов в одном ответе — как у polis. */
const ANSWER_MAX = 4000;

/**
 * «Анкета» желающего на курс: приглашение, вопросы по одному, «Готово», итог,
 * закрыта — состояние выбирают данные. Ответы лежат в polis: каждый выбор пишется
 * сразу, а где человек стоит, помнит адрес (`at`), поэтому «Пред.» и «След.»
 * ничего не пишут. Отметки множественного вопроса копятся в адресе (`picked`) и
 * уходят одним вызовом «След.».
 */
export const QuestionnaireScreenDef = ScreenDef.define({
  name: 'questionnaire',
  label: 'Анкета',
  description:
    'Анкета желающего на курс: кто прочтёт ответы, вопросы по одному, «Готово», итог.',
  hint: 'Отвечай на вопросы по одному — в конце нажми «Готово», и желание будет записано',
  params: v.strictObject({
    questionnaireId: F.uuid('анкеты'),
    intro: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          'Показать приглашение и кто прочтёт ответы перед первым вопросом',
        ),
      ),
    ),
    at: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Код вопроса, который показать; нет или его уже не спрашивают — первый без ответа',
        ),
      ),
    ),
    clarify: v.optional(
      v.pipe(
        v.boolean(),
        v.description('Ждём уточнение к выбранному варианту вопроса at'),
      ),
    ),
    picked: v.optional(
      v.pipe(
        v.array(v.string()),
        v.description(
          'Набор отмеченных вариантов множественного вопроса: нет — не правили, пустой массив — сняли все отметки',
        ),
      ),
    ),
  }),
  reads: [GetMyAnswerUcDef],
  data: QuestionnaireData,
  actions: {
    begin: {
      label: '▶️ Начать анкету',
      description: 'Открывает первый вопрос анкеты вместо приглашения.',
      hint: 'Открыть первый вопрос',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    reconsider: {
      label: '🙅 Я передумал',
      description:
        'Закрывает анкету до первого вопроса: желание не записывается.',
      hint: 'Отказаться от анкеты: желание не запишется',
      uc: AbandonCourseQuestionnaireUcDef,
      confirm: {
        label: 'Передумать?',
        description: 'Желание пройти курс не запишется.',
      },
    },
    pick: {
      label: 'Выбрать ответ',
      description: 'Записывает выбранный вариант как ответ на текущий вопрос.',
      hint: 'Нажми на подходящий вариант — ответ запишется сразу',
      uc: SaveAnswerUcDef,
      input: v.object({
        code: v.pipe(
          v.string(),
          v.nonEmpty(),
          v.description('Код выбранного варианта'),
        ),
      }),
      row: {
        list: 'picks',
        key: 'code',
        label: 'label',
        line: 'line',
        chosen: 'chosen',
      },
    },
    mark: {
      label: 'Отметить вариант',
      description:
        'Добавляет вариант к отмеченным или снимает отметку; ответ не записывается.',
      hint: 'Отметь подходящие варианты; повторное нажатие снимает отметку',
      input: v.object({
        code: v.pipe(
          v.string(),
          v.nonEmpty(),
          v.description('Код отмечаемого варианта'),
        ),
      }),
      row: {
        list: 'marks',
        key: 'code',
        label: 'label',
        line: 'line',
        chosen: 'chosen',
        many: true,
      },
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    write: {
      label: '✍️ Ответить',
      description: 'Записывает текст как ответ на текущий вопрос.',
      hint: 'Просто отправь ответ сообщением',
      uc: SaveAnswerUcDef,
      input: v.object({
        text: v.pipe(
          // Описание — до преобразования: после него JSON Schema графа его не
          // видит; не `v.trim()` — его она не переводит.
          F.sensitive(v.pipe(v.string(), v.description('Текст ответа'))),
          v.transform((text) => text.trim()),
          v.nonEmpty('Напиши ответ'),
          v.maxLength(
            ANSWER_MAX,
            `Слишком длинно: можно до ${ANSWER_MAX} знаков`,
          ),
        ),
      }),
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Возвращает к предыдущему вопросу; ответ на него сохранён.',
      hint: 'Вернуться к предыдущему вопросу',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    next: {
      label: 'След. ▶️',
      description:
        'Записывает отмеченные варианты и открывает следующий вопрос.',
      hint: 'Записать отмеченное и открыть следующий вопрос',
      uc: SaveAnswerUcDef,
    },
    keep: {
      label: 'След. ▶️',
      description:
        'Оставляет прежний ответ на вопрос и открывает следующий вопрос.',
      hint: 'Оставить прежний ответ и открыть следующий вопрос',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    skip: {
      label: '⏭️ Пропустить',
      description: 'Пропускает уточнение выбранного варианта.',
      hint: 'Пропустить уточнение и открыть следующий вопрос',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    complete: {
      label: '✅ Готово',
      description:
        'Заканчивает анкету: желание записано, ответы видны организаторам и ментору и больше не меняются.',
      hint: 'Закончить анкету и записать желание',
      uc: FinishCourseQuestionnaireUcDef,
    },
    abandon: {
      label: '⏹ Прервать анкету',
      description: 'Прерывает анкету: желание пройти курс не будет записано.',
      hint: 'Прервать анкету: желание не будет записано',
      uc: AbandonCourseQuestionnaireUcDef,
      confirm: QUESTIONNAIRE_ABANDON_CONFIRM,
      back: true,
    },
    finish: {
      label: '🎓 К курсу',
      description: 'Закрывает итог анкеты и возвращает к курсу.',
      hint: 'Вернуться к курсу',
    },
    leave: {
      label: '↩️ Закрыть',
      description: 'Закрывает сообщение о закрытой анкете.',
      hint: 'Выйти из закрытой анкеты',
    },
  },
  primary: 'write',
  catches: [
    AnswerErrors.OFF_PATH,
    AnswerErrors.FINISHED,
    AnswerErrors.NOT_WHOLE,
    AnswerErrors.NO_SUCH_OPTION,
    AnswerErrors.DOES_NOT_FIT,
    RoundErrors.CLOSED,
    WishErrors.NOT_ABANDONABLE,
    { error: AnswerErrors.TOO_LONG, field: 'text' },
    ...NOT_NOW_CATCHES,
  ],
  notes: {
    notNow: {
      label: NOT_NOW,
      description: 'polis не ответил: повтор доведёт до конца.',
    },
  },
  exits: {
    completed: {
      label: '✅ Анкета пройдена',
      description: 'Желание пройти курс закреплено.',
    },
    reconsidered: {
      label: '🙅 Анкета закрыта',
      description: 'Захочешь — нажми «Хочу» в карточке курса снова.',
    },
    abandoned: {
      label: '⏹ Анкета прервана',
      description: 'Начать заново можно в карточке курса.',
    },
  },
  examples: {
    intro: {
      label: 'Приглашение',
      description:
        'Перед первым вопросом: слова курса, кто прочтёт ответы и когда.',
      params: QuestionnaireExamples.params({ intro: true }),
      data: {
        ...inProgress,
        intro: true,
        inviteText: 'В анкете 3 вопроса.',
        question: QuestionnaireExamples.question(
          'single',
          'Какой у тебя опыт?',
          EXPERIENCE_OPTIONS,
        ),
        picks: QuestionnaireExamples.rows(EXPERIENCE_OPTIONS),
      },
    },
    single: {
      label: 'Одиночный выбор',
      description: 'Вопрос с одним вариантом ответа: нажатие записывает ответ.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'single',
          'Какой у тебя опыт?',
          EXPERIENCE_OPTIONS,
        ),
        picks: QuestionnaireExamples.rows(EXPERIENCE_OPTIONS),
      },
    },
    multiple: {
      label: 'Множественный выбор',
      description: 'Вопрос с несколькими вариантами: отметок ещё нет.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'multiple',
          'Что тебе интересно?',
          TOPIC_OPTIONS,
          { index: 2, total: 3 },
        ),
        previous: 'q0',
        marks: QuestionnaireExamples.rows(),
      },
    },
    multipleMarked: {
      label: 'Множественный выбор, есть отметки',
      description: 'Два варианта отмечены: «След.» записывает их ответом.',
      params: QuestionnaireExamples.params({ picked: ['fe', 'ops'] }),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'multiple',
          'Что тебе интересно?',
          TOPIC_OPTIONS,
          { index: 2, total: 3 },
        ),
        previous: 'q0',
        marks: QuestionnaireExamples.rows(TOPIC_OPTIONS, ['fe', 'ops']),
      },
    },
    other: {
      label: 'Одиночный выбор с «Другое»',
      description:
        'Вариант «Другое» просит уточнение: после нажатия бот ждёт текст.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'single',
          'Как ты узнал о школе?',
          HEARD_OTHER_OPTIONS,
        ),
        picks: QuestionnaireExamples.rows(HEARD_OTHER_OPTIONS),
      },
    },
    otherMultiple: {
      label: 'Множественный выбор с «Другое»',
      description: 'Отмечены «Фронтенд» и «Другое»: «След.» записывает набор.',
      params: QuestionnaireExamples.params({ picked: ['fe', 'other'] }),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'multiple',
          'Что тебе интересно?',
          TOPIC_OTHER_OPTIONS,
          { index: 2, total: 3 },
        ),
        previous: 'q0',
        marks: QuestionnaireExamples.rows(TOPIC_OTHER_OPTIONS, ['fe', 'other']),
      },
    },
    clarify: {
      label: 'Шаг уточнения',
      description:
        'Выбрано «Другое»: бот просит уточнение текстом, его можно пропустить.',
      params: QuestionnaireExamples.params({ at: 'q1', clarify: true }),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'single',
          'Как ты узнал о школе?',
          HEARD_OTHER_OPTIONS,
          { index: 2, total: 3 },
          {
            answer: { codes: ['other'] },
            clarifying: true,
          },
        ),
        previous: 'q0',
        picks: QuestionnaireExamples.rows(HEARD_OTHER_OPTIONS, ['other']),
      },
    },
    returned: {
      label: 'Возврат к одиночному вопросу',
      description:
        'Вернулись к вопросу с записанным ответом «Другое: Telegram-канал»: «След.» оставляет его.',
      params: QuestionnaireExamples.params({ at: 'q1' }),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'single',
          'Как ты узнал о школе?',
          HEARD_OTHER_OPTIONS,
          { index: 2, total: 3 },
          {
            answer: { codes: ['other'], clarify: { other: 'Telegram-канал' } },
          },
        ),
        previous: 'q0',
        picks: QuestionnaireExamples.rows(HEARD_OTHER_OPTIONS, ['other'], {
          other: 'Другое: «Telegram-канал»',
        }),
      },
    },
    returnedMultiple: {
      label: 'Возврат к множественному вопросу',
      description:
        'Вернулись к вопросу с записанным набором: «След.» оставляет его, отметки можно править.',
      params: QuestionnaireExamples.params({ at: 'q1' }),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'multiple',
          'Что тебе интересно?',
          TOPIC_OTHER_OPTIONS,
          { index: 2, total: 3 },
          {
            answer: { codes: ['fe', 'other'], clarify: { other: 'Rust' } },
          },
        ),
        previous: 'q0',
        marks: QuestionnaireExamples.rows(
          TOPIC_OTHER_OPTIONS,
          ['fe', 'other'],
          {
            other: 'Другое: «Rust»',
          },
        ),
      },
    },
    text: {
      label: 'Текстовый вопрос',
      description: 'Свободный ответ: человек отправляет текст сообщением.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'text',
          'Расскажи о себе',
          [],
          { index: 3, total: 3 },
        ),
        previous: 'q0',
      },
    },
    ready: {
      label: 'Готово',
      description:
        'Все вопросы отвечены: осталось проверить и нажать «Готово».',
      params: QuestionnaireExamples.params(),
      data: { status: 'ready', previous: 'q1' },
    },
    completed: {
      label: 'Итог',
      description: 'Анкета завершена: текст завершения и возврат к курсу.',
      params: QuestionnaireExamples.params(),
      data: {
        status: 'completed',
        completionText: 'Спасибо, что ответил!',
      },
    },
    abandoned: {
      label: 'Закрыта',
      description:
        'Анкету прервали; у прежних, перенесённых, — ещё и по простою.',
      params: QuestionnaireExamples.params(),
      data: { status: 'abandoned' },
    },
    longQuestion: {
      label: 'Длинный вопрос',
      description:
        'Длинный текст вопроса и восемь длинных вариантов: проверка лимитов сообщения.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'single',
          LONG_QUESTION_TEXT,
          LONG_OPTIONS,
        ),
        picks: QuestionnaireExamples.rows(LONG_OPTIONS),
      },
    },
  },
});
