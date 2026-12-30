import {
  QUESTIONNAIRE_WORDS,
  QuestionnaireContinueNotificationDef,
} from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «Продолжим анкету» без рода: сколько вопросов осталось (ни одного — нажать «Готово»), по какому курсу,
 * что ответы сохранены и что приглашение на набор — только после анкеты;
 * кнопка-ссылка — из `links`.
 */
export const QuestionnaireContinueView = NotificationPresenter.for(
  QuestionnaireContinueNotificationDef,
  ({ remaining, course }) =>
    `⏳ ${course === undefined ? 'Анкета' : QUESTIONNAIRE_WORDS.ofCourse(course)} не закончена — ${remaining === 0 ? 'осталось нажать «Готово»' : `осталось вопросов: ${remaining}`}. Ответы сохранены, продолжишь с того же места. Приглашение придёт на следующий набор после того, как анкета будет заполнена.`,
);
