import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  CloseLeftCampaignErDef,
  CreateReviewUcDef,
  CreateStudentCampaignErDef,
  OpenMissedWindowsJobDef,
  OpenReviewTasksErDef,
} from '../peer-review/contract';

/**
 * Окно отзывов. Исход один: окно закрывает время или возврат ушедшего, а не
 * последний написанный отзыв.
 */
export const ReviewProcessDef = ProcessDef.define({
  name: 'review',
  label: 'Отзывы',
  description: 'Открыто сказать друг другу, как прошла учёба.',
  actors: OpenSchoolActors,
  outcomes: { closed: 'Окно отзывов закрылось' },
  stages: {
    opened: {
      label: 'Открывается окно отзывов',
      description:
        'После итога и после ухода. Об одном уходе из потока окно бывает один раз: ушёл снова — второго нет.',
      who: ['program'],
      operations: [
        CreateStudentCampaignErDef,
        OpenMissedWindowsJobDef,
        OpenReviewTasksErDef,
      ],
      next: [{ when: 'студенту и ментору пришла задача', to: 'writing' }],
    },
    writing: {
      label: 'Пишут отзывы',
      description:
        'После итога студент пишет ментору и соученикам, после ухода — только ментору; ментор пишет студенту. Отзыв можно не писать; написанный — переписать, пока окно открыто.',
      who: ['student', 'mentor', 'program'],
      operations: [CreateReviewUcDef, CloseLeftCampaignErDef],
      next: [
        { when: 'прошло 7 дней', outcome: 'closed' },
        { when: 'ушедший вернулся раньше', outcome: 'closed' },
      ],
    },
  },
});
