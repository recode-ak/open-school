import type { StudyDayAr } from '@o-scl/domain/stream';
import type { Repository } from 'dmg-core/app';

/** Порт репозитория учебных дней: принимает и возвращает Ar (API-03). */
export type StudyDayRepo = Repository<StudyDayAr> & {
  /** День потока по id (`StudyDayId`). */
  findById(uuid: string): Promise<StudyDayAr | undefined>;
  /** Дни, чья запись в polis ждёт: начатая (`pending`) и на стирание. */
  findAwaitingPolis(): Promise<StudyDayAr[]>;
  /** Понедельники, чья запись о прошедшей неделе начата и ждёт. */
  findWeeksAwaitingPolis(): Promise<StudyDayAr[]>;
};
