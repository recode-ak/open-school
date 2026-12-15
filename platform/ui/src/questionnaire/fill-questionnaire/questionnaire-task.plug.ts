import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  AbandonUcDef,
  GetRespondentViewUcDef,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireErrors,
} from '@o-scl/domain/questionnaire/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { WISH_PENDING_NOTE } from '../../courses/shared/wish-data';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { QUESTIONNAIRE_ABANDON_CONFIRM } from '../shared/questionnaire-data';
import { QuestionnaireScreenDef } from './questionnaire.screen';

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/**
 * Вклад анкет в «Мои задачи» (место «вид дела», ключ — вид задачи начатой
 * анкеты): дело респондента — завершить анкету. Дело о себе: «о ком» и
 * «Ждёт» нет — решить, садиться ли сейчас, помогает число оставшихся
 * вопросов. «Продолжить» — анкета на текущем вопросе (экран `start` сторис
 * анкеты), «Прервать» — с подтверждением, как в самой анкете, без заметки
 * итога.
 */
export const QuestionnaireTaskPlugDef = PlugDef.define({
  name: 'questionnaireTask',
  label: 'Начатая анкета',
  description:
    'Дело «Моих задач»: начатая анкета ждёт, когда респондент её завершит, — продолжить или прервать.',
  socket: TaskKindSocketDef,
  key: QUESTIONNAIRE_TASK_KINDS.complete,
  reads: [GetRespondentViewUcDef, GetCourseUcDef],
  data: v.object({
    questionnaireId: F.uuid('анкеты — адрес «Продолжить» и «Прервать»'),
    about: v.pipe(
      v.string(),
      v.description(
        'Название анкеты: «Анкета по курсу «…»»; курса нет или он не прочитан — «Анкета»',
      ),
    ),
    courseLine: v.pipe(
      v.string(),
      v.description(
        'Строка курса «📚 Курс: …»; курса нет или он не прочитан — пусто, строки нет',
      ),
    ),
    remaining: count('Сколько вопросов анкеты осталось, считая текущий'),
    total: count('Сколько вопросов на маршруте анкеты'),
  }),
  texts: {
    title: '📝 Завершить анкету',
    lines: [
      `{about} не закончена. ${WISH_PENDING_NOTE}`,
      '{courseLine}',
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
        'Прерывает анкету: желание пройти курс не будет записано; подтверждение — как в самой анкете; на месте карточки — следующее дело, заметки итога нет.',
      hint: 'Прервать анкету: желание не будет записано',
      effect: 'желание не запишется; начать заново можно с карточки курса',
      uc: AbandonUcDef,
      confirm: QUESTIONNAIRE_ABANDON_CONFIRM,
      catches: [
        {
          error: QuestionnaireErrors.NOT_ACTIVE,
          note: 'ℹ️ Анкета уже завершена или прервана — дело ушло.',
        },
      ],
    },
  },
});
