import type { StudentAr, StudentMark } from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import type { Repository } from 'dmg-core/app';

/**
 * Порт репозитория студентов: принимает и возвращает Ar (API-03). Новую
 * запись, которой polis ещё не подтвердил (`isUnconfirmed()`), отдают только
 * `findBegun` и `marks`: для остальных её пока нет.
 */
export type StudentRepo = Repository<StudentAr> & {
  /** Запись студента по UUID. */
  findById(uuid: string): Promise<StudentAr | undefined>;

  /** Все записи студентов потока (любого статуса). */
  findByStream(streamId: string): Promise<StudentAr[]>;

  /** Все записи студентов указанных потоков (любого статуса), один проход по хранилищу. */
  findByStreams(streamIds: readonly string[]): Promise<StudentAr[]>;

  /** Все записи пользователя (любого статуса). */
  findByUser(userId: string): Promise<StudentAr[]>;

  /** Записи, которые учатся или зачислены (`active`, `enrolled`) — для обхода Job. */
  findStudying(): Promise<StudentAr[]>;

  /**
   * Записи с открытым занятием у живой записи — отбор Job занятий (D-87).
   * Признак формулирует вопрос `StudentAr.hasOpenSession()`.
   */
  findWithOpenSession(): Promise<StudentAr[]>;

  /** Ждущие заявки в идущий поток (`isRequested()`) — сверка задач ментора. */
  findRequested(): Promise<StudentAr[]>;

  /** Ждущие просьбы ушедших вернуться (`hasPendingReturn()`) — сверка задач ментора. */
  findReturnRequested(): Promise<StudentAr[]>;

  /** Завершённые записи (любой исход модуля, `isGraduate()`) — кандидаты пересмотра выпускников. */
  findGraduates(): Promise<StudentAr[]>;

  /**
   * Чья учёба кончилась позже `since` (`hasEndedSince`). Момент — события, а
   * не записи: дописанное задним числом сюда не попадает.
   */
  findEndedSince(since: Timestamp): Promise<StudentAr[]>;

  /**
   * Записи потока, чьё действие ещё у polis (`begun()`), — и новые, не
   * подтверждённые.
   */
  findBegun(streamId: string): Promise<StudentAr[]>;

  /**
   * Отметки всех записей, и неподтверждённых: только хранилище школы, без
   * polis.
   */
  marks(): Promise<StudentMark[]>;
};
