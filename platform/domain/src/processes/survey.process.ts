import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  AbandonCourseQuestionnaireUcDef,
  CreateCourseWishUcDef,
  FinishCourseQuestionnaireUcDef,
  RemindCourseQuestionnairesJobDef,
  SyncCourseRoundsJobDef,
} from '../wish/contract';

/** Анкета курса. Вопросы и ответы — в polis, желание — в школе. */
export const SurveyProcessDef = ProcessDef.define({
  name: 'survey',
  label: 'Анкета',
  description: 'От первого вопроса до законченной или прерванной анкеты.',
  actors: OpenSchoolActors,
  outcomes: { full: 'Закончена', dropped: 'Прервана' },
  stages: {
    started: {
      label: 'Получает анкету',
      description:
        'Человек захотел на курс — программа открывает анкету в polis, и у него появляется задача «Завершить анкету». polis молчит — анкета не начнётся, и желания нет.',
      who: ['student', 'program'],
      operations: [CreateCourseWishUcDef],
      next: [{ when: 'анкета открыта', to: 'answering' }],
    },
    answering: {
      label: 'Отвечает на вопросы',
      description:
        'Каждый ответ сразу записан в polis, к прошлому вопросу можно вернуться. Замолчал — программа напомнит через сутки и через неделю; сама анкету не закрывает.',
      who: ['student', 'program'],
      operations: [
        FinishCourseQuestionnaireUcDef,
        AbandonCourseQuestionnaireUcDef,
        RemindCourseQuestionnairesJobDef,
        SyncCourseRoundsJobDef,
      ],
      next: [
        { when: 'ответил на всё и нажал «Готово»', outcome: 'full' },
        { when: 'прервал сам', outcome: 'dropped' },
      ],
    },
  },
});
