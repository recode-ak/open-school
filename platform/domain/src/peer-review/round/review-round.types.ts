import type { Timestamp } from 'dmg-core';
import type { FateKey, StudentFate } from '../review-campaign/student-fate.dqs';

/** Кого спрашивает круг: ментора и самого студента. По роли назван и лист. */
export type ReviewRoundRole = 'mentor' | 'student';

/** Из чего строится круг. */
export type ReviewRoundAbout = {
  readonly roundId: string;
  /** id строки каждого спрошенного; он же ключ его задачи в polis. */
  readonly askedIds: Readonly<Record<ReviewRoundRole, string>>;
  /** Полис потока. */
  readonly polisId: string;
  readonly key: FateKey;
  readonly mentorId: string;
  readonly fate: StudentFate;
  /** Когда кончилась учёба: день, которым карточка отзыва закрывает «Учёба: с — по». */
  readonly settledAt: Timestamp;
  /** Когда polis закроет круг сам; нет — срока у круга не будет. */
  readonly expiresAt?: Timestamp;
};
