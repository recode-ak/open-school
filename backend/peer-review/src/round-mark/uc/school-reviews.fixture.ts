import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import type { ListStreamCardsUcDef } from '@o-scl/domain/stream/contract';
import type { OutputOf } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { polisOf } from '../../peer-review.fixture';
import { closedRound, MENTOR, ROUND, STREAM } from '../round-mark.fixture';

type StreamCard = OutputOf<typeof ListStreamCardsUcDef>[number];

/** Поток школы; `startDate` — порядок. */
export const streamCard = (uuid: string, startDate: number): StreamCard => ({
  ...{ uuid, startDate, title: 'Поток', status: 'active', mentorId: MENTOR },
  ...{ moduleId: testUuid('модуль'), schoolId: testUuid('школа') },
});

/** Ментор сказал о студенте — строкой `listPersonAnswers`. */
export const saidAbout = (
  personId: string,
): OutputOf<typeof ListPersonAnswersUcDef>['items'][number] => {
  const { occasion, refs } = closedRound();
  return {
    ...{ roundId: ROUND, askedId: testUuid(6), polisId: polisOf(STREAM) },
    ...{ occasion, refs, personId, author: { personId: MENTOR } },
    as: { code: 'student', label: 'студент' },
    said: [
      {
        ...{ part: 'student', question: 'text', text: 'Отзыв о студенте' },
        words: 'Молодец',
      },
    ],
    ...{ finishedAt: 2, asked: 1, answered: 1, closedAt: 2 },
  };
};
