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
