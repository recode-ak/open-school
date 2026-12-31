import { REVIEW_TEXT_MAX_LENGTH } from '@o-scl/domain/peer-review/contract';
import { CAMPAIGN_A, STUDENT } from '../shared/review-examples';
import type { ReviewAnswerCard } from './review-answer-card';

const DAY = 86_400_000;
/** Старт потока примеров: 01.09.2026. */
const STARTED = Date.UTC(2026, 8, 1, 4, 0);
/** Конец учёбы в примерах: 18.09.2026. */
const SETTLED = Date.UTC(2026, 8, 18, 12, 0);

/** Отзыв студента о менторе: студент закончил учёбу, ответили оба спрошенных. */
export const REVIEW_TO_MENTOR = {
  occasion: {
    label: 'Учёба закончена',
    stream: 'JS Core — Поток 1',
    mentor: 'Алексей Ментор',
    studiedFrom: STARTED,
    settledAt: SETTLED,
  },
  writtenAt: SETTLED + 2 * DAY,
  author: { name: 'Иван Студент', role: 'student', status: 'completed_passed' },
  recipient: { name: 'Алексей Ментор', role: 'mentor' },
  text: 'Объясняет понятно, всегда на связи.',
  ...{ asked: 1, answered: 1 },
  ...{ isAboutMe: false, isMine: false },
  address: {
    roundId: '00000000-0000-4000-8000-0000000e0501',
    ...{ askedId: CAMPAIGN_A, personId: STUDENT },
  },
} as const satisfies ReviewAnswerCard;

/** Второй отзыв о том же менторе — раньше и с другим исходом. */
export const EARLIER_REVIEW_TO_MENTOR = {
  ...REVIEW_TO_MENTOR,
  writtenAt: SETTLED + DAY,
  author: {
    name: 'Пётр Студент',
    role: 'student',
    status: 'completed_not_passed',
  },
  text: 'Сложно, но полезно.',
} as const satisfies ReviewAnswerCard;

/** Адресат ответил рядом с отзывом; карточку открыл он сам. */
export const ANSWERED_REVIEW = {
  ...REVIEW_TO_MENTOR,
  ownWord: {
    text: 'Спасибо! Со второй недели отвечал быстрее.',
    at: SETTLED + 5 * DAY,
  },
  isAboutMe: true,
} as const satisfies ReviewAnswerCard;

/** Карточку открыл автор: отзыв можно отредактировать. */
export const OWN_REVIEW = {
  ...REVIEW_TO_MENTOR,
  isMine: true,
} as const satisfies ReviewAnswerCard;

/** Отзыв и ответ предельной длины: обрезанное целиком — отдельным ходом. */
export const LONGEST_REVIEW = {
  ...ANSWERED_REVIEW,
  text: 'Слово '
    .repeat(REVIEW_TEXT_MAX_LENGTH)
    .slice(0, REVIEW_TEXT_MAX_LENGTH),
  ownWord: {
    ...ANSWERED_REVIEW.ownWord,
    text: 'Ответ '
      .repeat(REVIEW_TEXT_MAX_LENGTH)
      .slice(0, REVIEW_TEXT_MAX_LENGTH),
  },
} as const satisfies ReviewAnswerCard;
