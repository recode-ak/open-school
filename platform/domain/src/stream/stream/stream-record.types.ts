import type { ListPolisesUcDef } from '@o-scl/domain/polis/contract';
import { F, type OutputOf, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import { StreamState } from './stream.state';

/**
 * Школьная половина потока — то, что лежит в файле школы. Кто ведёт поток и на
 * каком он этапе, хранит polis: `StreamRecord` собирает из двух половин
 * состояние агрегата.
 */
export const StreamRecordState = v.object({
  ...v.omit(StreamState, ['status', 'mentorId', 'launchedBy', 'completedBy'])
    .entries,
  archived: v.optional(F.boolean('Поток в архиве; нет — не в архиве')),
});
export type StreamRecordState = v.InferOutput<typeof StreamRecordState>;

/**
 * Отметка потока: какой он в хранилище школы прямо сейчас. polis для неё не
 * нужен, поэтому видны и начатые потоки.
 */
export type StreamMark = {
  readonly uuid: string;
  readonly schoolId: string;
  /** Занимает название и «начатое» создание. */
  readonly title: string;
  readonly version: number;
  /** Последний вызов polis по начатому действию; нет — ничего не начато. */
  readonly calledAt?: Timestamp;
};

/** Полис потока, как его отдаёт список полисов. */
export type StreamPolis = Pick<
  OutputOf<typeof ListPolisesUcDef>[number],
  'leader' | 'enrollmentOpen' | 'closed'
>;

/**
 * Прочитанный поток или то, что с ним не так:
 * - `no_polis` — polis такого полиса не знает: поток не собрать;
 * - `closed_in_polis` — полис закрыт, а школа поток не завершала.
 */
export type StreamRecordRead =
  | { readonly state: StreamState; readonly problem?: 'closed_in_polis' }
  | { readonly state?: undefined; readonly problem: 'no_polis' };
