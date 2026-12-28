import type { StreamAr, StreamMark, StreamState } from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import type { Repository } from 'dmg-core/app';

/** Необязательные условия выборки потоков; заданные объединяются по «и». */
export type StreamFilter = {
  readonly status?: StreamState['status'];
  readonly mentorId?: string;
  readonly schoolId?: string;
};

/**
 * Порт репозитория потоков: принимает и возвращает Ar (API-03). Нового потока,
 * которого polis ещё не подтвердил, не отдаёт никто, кроме `findBegun` и
 * `marks`.
 */
export type StreamRepo = Repository<StreamAr> & {
  /** Поток по UUID. */
  findById(uuid: string): Promise<StreamAr | undefined>;

  /** Потоки по набору UUID: отсутствующие просто не попадают в ответ. */
  findByIds(ids: readonly string[]): Promise<StreamAr[]>;

  /** Потоки по фильтру; без условий — все. */
  findAll(filter?: StreamFilter): Promise<StreamAr[]>;

  /**
   * Потоки с живой темой, чей срок удаления `topic.removeAt` наступил к `at`.
   * Статус не смотрит: после завершения поток мог уйти в архив до срока.
   */
  findTopicsDue(at: Timestamp): Promise<StreamAr[]>;

  /**
   * Потоки, которым в момент `at` пора напомнить об удалении темы — вопрос Ar
   * `isTopicAnnounceDue`. Статус не смотрит, как и `findTopicsDue`.
   */
  findTopicsToAnnounce(at: Timestamp): Promise<StreamAr[]>;

  /** Потоки, чьё действие ещё у polis, и новые среди них. */
  findBegun(): Promise<StreamAr[]>;

  /** Отметки всех потоков, как они записаны в школе; polis не спрашивает. */
  marks(): Promise<readonly StreamMark[]>;

  /**
   * Выполнить задачу, когда закончились прежние, взятые этим же методом: пара
   * «прочитать — записать» проходит без чужих перемен внутри (`StreamGate`).
   */
  exclusive<T>(task: () => Promise<T>): Promise<T>;
};
