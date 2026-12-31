import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  AbandonCourseQuestionnaireUcDef,
  COURSE_QUESTIONNAIRE_TASK_KINDS,
  WishErrors,
} from '@o-scl/domain/wish/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { WISH_PENDING_NOTE } from '../../courses/shared/wish-data';
import { NOT_NOW } from '../../not-now';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import {
  QUESTIONNAIRE_ABANDON_CONFIRM,
  QUESTIONNAIRE_WORDS,
} from '../shared/questionnaire-data';
import { QuestionnaireScreenDef } from './questionnaire.screen';

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/** Карточка начатой анкеты: одна на оба вида дела — нового и перенесённого. */
export const QUESTIONNAIRE_TASK_CARD = {
  socket: TaskKindSocketDef,
  reads: [GetMyAnswerUcDef, GetCourseUcDef],
  data: v.object({
    questionnaireId: F.uuid('анкеты — адрес «Продолжить» и «Прервать»'),
    courseTitle: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Название курса анкеты; нет — его не прочитали: без строки «📚 Курс»',
        ),
      ),
    ),
    remaining: count('Сколько вопросов ещё не отвечено'),
    total: count('Сколько вопросов спрашивают сейчас'),
  }),
  texts: {
    title: '📝 Завершить анкету',
    lines: [
      {
        when: 'courseTitle',
        text: `Анкета по курсу «{courseTitle}» не закончена. ${WISH_PENDING_NOTE}`,
        else: `Анкета не закончена. ${WISH_PENDING_NOTE}`,
      },
    ],
    facts: [
      {
        when: 'courseTitle',
        text: `${QUESTIONNAIRE_WORDS.course} {courseTitle}`,
      },
      '❓ Осталось вопросов: {remaining} из {total}',
    ],
  },
  variants: {
    continue: {
      label: '▶️ Продолжить анкету',
      description: 'Открывает анкету на текущем вопросе с прежними ответами.',
      hint: 'Заверши анкету — и желание будет записано',
      effect: 'откроется следующий вопрос, ответы сохранены',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    abandon: {
      label: '⏹ Прервать анкету',
      description:
        'Прерывает анкету: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующая задача, заметки итога нет.',
      hint: 'Прервать анкету: желание не будет записано',
      effect: 'желание не запишется; начать заново можно с карточки курса',
      uc: AbandonCourseQuestionnaireUcDef,
      confirm: QUESTIONNAIRE_ABANDON_CONFIRM,
      catches: [
        {
          error: WishErrors.NOT_ABANDONABLE,
          note: 'ℹ️ Анкета уже завершена или прервана — задача ушла.',
        },
        { error: CoreErrors.SERVICE_UNAVAILABLE, note: NOT_NOW },
        { error: CoreErrors.SERVER_INTERNAL, note: NOT_NOW },
      ],
    },
  },
} as const;

/**
 * Вклад анкет в «На мне» (место «вид задачи»): задача желающего — завершить
 * анкету. Задача о себе: «о ком» и «Ждёт» нет — решить, садиться ли сейчас,
 * помогает число оставшихся вопросов. «Продолжить» — анкета на первом вопросе
 * без ответа, «Прервать» — с подтверждением, как в самой анкете, без заметки
 * итога.
 */
export const QuestionnaireTaskPlugDef = PlugDef.define({
  name: 'courseQuestionnaireTask',
  label: 'Начатая анкета',
  description:
    'Задача «На мне»: начатая анкета ждёт, когда человек её завершит, — продолжить или прервать.',
  key: COURSE_QUESTIONNAIRE_TASK_KINDS.questionnaire,
  ...QUESTIONNAIRE_TASK_CARD,
});
