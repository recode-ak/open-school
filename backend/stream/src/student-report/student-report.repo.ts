import type { StudentReportAr } from '@o-scl/domain/stream';
import type { Repository } from 'dmg-core/app';

/** Порт репозитория записей о днях и неделях студентов: принимает и возвращает Ar (API-03). */
export type StudentReportRepo = Repository<StudentReportAr> & {
  /** Запись по id (`StudentReportId`). */
  findById(uuid: string): Promise<StudentReportAr | undefined>;
  /** Записи одного дня школы и недели, которая им кончилась: о ком уже позаботились. */
  findByDay(day: string): Promise<StudentReportAr[]>;
  /** Записи, которые ждут polis: начатые (`pending`) и на стирание. */
  findAwaitingPolis(): Promise<StudentReportAr[]>;
};
