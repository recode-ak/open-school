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
  ...{ hasPast: false, isAboutMe: false, isMine: false },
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

/** Полдень 5 января 2027 в Уральске: правка и снятие — после закрытия окна. */
const REVISED = Date.UTC(2027, 0, 5, 7);

/** Автор исправил отзыв, адресат дописал своё; карточку открыл адресат. */
export const REVISED_REVIEW = {
  ...REVIEW_TO_MENTOR,
  revisedAt: REVISED,
  ownWord: {
    text: 'Спасибо! Со второй недели отвечал быстрее.',
    at: REVISED + DAY,
    isRevised: false,
  },
  ...{ hasPast: true, isAboutMe: true },
} as const satisfies ReviewAnswerCard;

const { text: _, ...WITHOUT_TEXT } = REVIEW_TO_MENTOR;
/** Автор снял отзыв и смотрит на карточку: прежний текст открывается отдельно. */
export const TAKEN_BACK_REVIEW = {
  ...WITHOUT_TEXT,
  ...{ takenBackAt: REVISED, hasPast: true, isMine: true },
} as const satisfies ReviewAnswerCard;

/** Отзыв и слово предельной длины: слово обрезано, целиком — отдельным ходом. */
export const LONGEST_REVIEW = {
  ...REVISED_REVIEW,
  text: 'Слово '
    .repeat(REVIEW_TEXT_MAX_LENGTH)
    .slice(0, REVIEW_TEXT_MAX_LENGTH),
  ownWord: {
    ...REVISED_REVIEW.ownWord,
    text: 'Ответ '
      .repeat(REVIEW_TEXT_MAX_LENGTH)
      .slice(0, REVIEW_TEXT_MAX_LENGTH),
  },
} as const satisfies ReviewAnswerCard;
