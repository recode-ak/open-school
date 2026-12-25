import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  AbandonUcDef,
  AnswerUcDef,
  GoBackUcDef,
  KeepAnswerUcDef,
  OpenQuestionnaireTaskErDef,
  RemindIdleQuestionnairesJobDef,
  SkipClarificationUcDef,
  StartQuestionnaireUcDef,
} from '../questionnaire/contract';

/** Анкета курса. Приглашения в likert-анкету — не здесь: их никто не шлёт. */
export const SurveyProcessDef = ProcessDef.define({
  name: 'survey',
  label: 'Анкета',
  description: 'От первого вопроса до заполненной или прерванной анкеты.',
  actors: OpenSchoolActors,
  outcomes: { full: 'Заполнена', dropped: 'Прервана' },
  stages: {
    started: {
      label: 'Получает анкету',
      description:
        'Программа открывает анкету, как только человек захотел на курс, и заводит ему задачу «Завершить анкету».',
      who: ['program'],
      operations: [StartQuestionnaireUcDef, OpenQuestionnaireTaskErDef],
      next: [{ when: 'анкета открыта', to: 'answering' }],
    },
    answering: {
      label: 'Отвечает на вопросы',
      description:
        'К прошлому вопросу можно вернуться. Замолчал — программа напомнит через сутки и через неделю; сама анкету не закрывает.',
      who: ['student', 'program'],
      operations: [
        AnswerUcDef,
        KeepAnswerUcDef,
        SkipClarificationUcDef,
        GoBackUcDef,
        AbandonUcDef,
        RemindIdleQuestionnairesJobDef,
      ],
      next: [
        { when: 'ответил на всё', outcome: 'full' },
        { when: 'прервал сам', outcome: 'dropped' },
      ],
    },
  },
});
