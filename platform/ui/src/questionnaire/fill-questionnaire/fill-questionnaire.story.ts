import { StoryDef } from 'dmg-ui';
import { QuestionnaireScreenDef } from './questionnaire.screen';
// gen:imports

/** Заполнение анкеты: один экран «Анкета», состояния выбирают данные; вход — «Хочу» и «Продолжить анкету» из курсов и «На мне» или ссылка уведомления. */
export const FillQuestionnaireStoryDef = StoryDef.define({
  name: 'fillQuestionnaire',
  label: 'Заполнение анкеты',
  description:
    'Респондент принимает приглашение, отвечает на вопросы по одному и получает итог.',
  hint: 'Ответь на вопросы анкеты, чтобы желание пройти курс закрепилось',
  callers: ['user'],
  goal: 'чтобы записать желание пройти курс',
  start: QuestionnaireScreenDef,
  screens: [
    QuestionnaireScreenDef,
    // gen:screens
  ],
  outcomes: {
    completed: {
      label: '✅ Анкета пройдена',
      description: 'Желание пройти курс закреплено.',
      exits: [QuestionnaireScreenDef.exits.completed],
    },
    reconsidered: {
      label: '🙅 Анкета закрыта',
      description: 'Захочешь — нажми «Хочу» в карточке курса снова.',
      exits: [QuestionnaireScreenDef.exits.reconsidered],
    },
    abandoned: {
      label: '⏹ Анкета прервана',
      description: 'Начать заново можно в карточке курса.',
      exits: [QuestionnaireScreenDef.exits.abandoned],
    },
    skipped: {
      label: '⏭️ Анкета пропущена',
      description: 'Приглашение закрыто.',
      exits: [QuestionnaireScreenDef.exits.skipped],
    },
  },
});
