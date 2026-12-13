import {
  AbandonUcDef,
  AnswerUcDef,
  DeclineInviteUcDef,
  GetRespondentViewUcDef,
  GoBackUcDef,
  KeepAnswerUcDef,
  QuestionnaireErrors,
  SkipClarificationUcDef,
  StartByInviteUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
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
  SCALE_OPTIONS,
  TOPIC_OPTIONS,
  TOPIC_OTHER_OPTIONS,
} from '../shared/questionnaire-examples';

const inProgress = {
  kind: 'standard',
  status: 'in_progress',
} as const;

/**
 * «Анкета»: одно состояние выбирают данные, а не отдельные экраны —
 * приглашение (Лайкерт или параметр `intro`), вопрос трёх видов, итог,
 * закрыта. Отметки множественного вопроса копятся в адресе (`picked`),
 * ответ уходит одним вызовом «След.»; «Начать анкету» и отметка не растят
 * путь беседы — это тот же экран с другим адресом.
 */
export const QuestionnaireScreenDef = ScreenDef.define({
  name: 'questionnaire',
  label: 'Анкета',
  description:
    'Анкета респондента: приглашение, вопросы по одному, итог и закрытая анкета.',
  hint: 'Отвечай на вопросы по одному — когда анкета закончится, желание будет записано',
  params: v.strictObject({
    questionnaireId: F.uuid('анкеты'),
    intro: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          'Показать приглашение стандартной анкеты перед первым вопросом',
        ),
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
  reads: [GetRespondentViewUcDef],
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
      uc: AbandonUcDef,
      confirm: {
        label: 'Передумать?',
        description: 'Желание пройти курс не запишется.',
      },
    },
    accept: {
      label: '▶️ Начать',
      description: 'Принимает приглашение и открывает первый вопрос.',
      hint: 'Принять приглашение и открыть первый вопрос',
      uc: StartByInviteUcDef,
    },
    decline: {
      label: '⏭️ Пропустить',
      description: 'Отказывается от приглашения: анкета закрывается.',
      hint: 'Отказаться от приглашения',
      uc: DeclineInviteUcDef,
      confirm: {
        label: 'Пропустить анкету?',
        description: 'Анкета закроется.',
      },
    },
    pick: {
      label: 'Выбрать ответ',
      description: 'Записывает выбранный вариант как ответ на текущий вопрос.',
      hint: 'Нажми на подходящий вариант — ответ запишется сразу',
      uc: AnswerUcDef,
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
      uc: AnswerUcDef,
      // Своя схема входа: текст ответа, без метки — ответ открыт во внутренних логах.
      input: v.object({
        text: v.pipe(v.string(), v.description('Текст ответа')),
      }),
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Возвращает к предыдущему вопросу; ответ на него сохранён.',
      hint: 'Вернуться к предыдущему вопросу',
      uc: GoBackUcDef,
    },
    next: {
      label: 'След. ▶️',
      description:
        'Записывает отмеченные варианты и открывает следующий вопрос.',
      hint: 'Записать отмеченное и открыть следующий вопрос',
      uc: AnswerUcDef,
    },
    keep: {
      label: 'След. ▶️',
      description:
        'Оставляет прежний ответ на вопрос и открывает следующий вопрос.',
      hint: 'Оставить прежний ответ и открыть следующий вопрос',
      uc: KeepAnswerUcDef,
    },
    skip: {
      label: '⏭️ Пропустить',
      description: 'Пропускает уточнение выбранного варианта.',
      hint: 'Пропустить уточнение и открыть следующий вопрос',
      uc: SkipClarificationUcDef,
    },
    abandon: {
      label: '⏹ Прервать анкету',
      description: 'Прерывает анкету: желание пройти курс не будет записано.',
      hint: 'Прервать анкету: желание не будет записано',
      uc: AbandonUcDef,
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
    QuestionnaireErrors.QUESTION_NOT_CURRENT,
    QuestionnaireErrors.NOT_IN_PROGRESS,
    QuestionnaireErrors.NOT_ACTIVE,
    QuestionnaireErrors.NOT_INVITED,
    QuestionnaireErrors.NO_PREVIOUS_QUESTION,
    QuestionnaireErrors.CLARIFICATION_NOT_PENDING,
    QuestionnaireErrors.NO_ANSWER_TO_KEEP,
    { error: QuestionnaireErrors.INVALID_ANSWER, field: 'text' },
  ],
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
    skipped: {
      label: '⏭️ Анкета пропущена',
      description: 'Приглашение закрыто.',
    },
  },
  examples: {
    intro: {
      label: 'Приглашение',
      description:
        'Стандартная анкета: текст приглашения перед первым вопросом.',
      params: QuestionnaireExamples.params({ intro: true }),
      data: {
        ...inProgress,
        intro: true,
        inviteText: 'Ответь на несколько вопросов — это займёт пару минут.',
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
          { hasPrevious: true },
        ),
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
          { hasPrevious: true },
        ),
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
          { hasPrevious: true },
        ),
        marks: QuestionnaireExamples.rows(TOPIC_OTHER_OPTIONS, ['fe', 'other']),
      },
    },
    clarify: {
      label: 'Шаг уточнения',
      description:
        'Выбрано «Другое»: бот просит уточнение текстом, его можно пропустить.',
      params: QuestionnaireExamples.params(),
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
            hasPrevious: true,
          },
        ),
        picks: QuestionnaireExamples.rows(HEARD_OTHER_OPTIONS, ['other']),
      },
    },
    returned: {
      label: 'Возврат к одиночному вопросу',
      description:
        'Вернулись к вопросу с записанным ответом «Другое: Telegram-канал»: «След.» оставляет его.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'single',
          'Как ты узнал о школе?',
          HEARD_OTHER_OPTIONS,
          { index: 2, total: 3 },
          {
            answer: { codes: ['other'], text: 'Telegram-канал' },
            hasPrevious: true,
          },
        ),
        picks: QuestionnaireExamples.rows(HEARD_OTHER_OPTIONS, ['other'], {
          other: 'Другое: «Telegram-канал»',
        }),
      },
    },
    returnedMultiple: {
      label: 'Возврат к множественному вопросу',
      description:
        'Вернулись к вопросу с записанным набором: «След.» оставляет его, отметки можно править.',
      params: QuestionnaireExamples.params(),
      data: {
        ...inProgress,
        question: QuestionnaireExamples.question(
          'multiple',
          'Что тебе интересно?',
          TOPIC_OTHER_OPTIONS,
          { index: 2, total: 3 },
          {
            answer: { codes: ['fe', 'other'], text: 'Rust' },
            hasPrevious: true,
          },
        ),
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
          { hasPrevious: true },
        ),
      },
    },
    scale: {
      label: 'Шкала Лайкерта',
      description: 'Вопрос Лайкерта: пять вариантов шкалы цифрами в ряд.',
      params: QuestionnaireExamples.params(),
      data: {
        kind: 'likert',
        status: 'in_progress',
        question: QuestionnaireExamples.question(
          'single',
          'Пишет код чисто',
          SCALE_OPTIONS,
          {
            index: 1,
            total: 4,
          },
        ),
        picks: QuestionnaireExamples.rows(SCALE_OPTIONS),
      },
    },
    likertInvite: {
      label: 'Приглашение Лайкерта',
      description:
        'Анкета Лайкерта ждёт ответа на приглашение: «Начать» или «Пропустить».',
      params: QuestionnaireExamples.params(),
      data: {
        kind: 'likert',
        status: 'invited',
        inviteText: 'Оцени работу коллеги, пожалуйста.',
        whyText: 'Это помогает ему расти.',
      },
    },
    completed: {
      label: 'Итог',
      description: 'Анкета завершена: текст завершения и возврат к курсу.',
      params: QuestionnaireExamples.params(),
      data: {
        kind: 'standard',
        status: 'completed',
        completionText: 'Спасибо, что ответил!',
      },
    },
    abandoned: {
      label: 'Закрыта',
      description:
        'Анкета прервана человеком; у лежащих записей — и по простою (прежнее закрытие).',
      params: QuestionnaireExamples.params(),
      data: { kind: 'standard', status: 'abandoned' },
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
