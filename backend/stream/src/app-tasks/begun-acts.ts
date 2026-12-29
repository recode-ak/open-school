import {
  STREAM_TASK_KINDS,
  type StreamMark,
  type StudentMark,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import type { BegunActsDeps, StreamTaskRef } from './begun-acts.types';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Записи и потоки с начатым действием: чем оно кончится, школа ещё не знает,
 * поэтому сверка оставляет их дела как лежат в polis. Остальных это не держит.
 *
 * @see ../stream/job/sync-stream-tasks.job.test.ts
 */
export class BegunActs {
  private constructor(
    private readonly streams: readonly StreamMark[],
    private readonly students: readonly StudentMark[],
  ) {}

  static async read({ streams, students }: BegunActsDeps): Promise<BegunActs> {
    const isBegun = ({ begun }: StreamMark | StudentMark) =>
      begun !== undefined;
    return new BegunActs(
      (await streams.marks()).filter(isBegun),
      (await students.marks()).filter(isBegun),
    );
  }

  isEmpty(): boolean {
    return this.streams.length + this.students.length === 0;
  }

  /**
   * Дело ждёт исхода действия: студента — своего и потока, «Завершить поток» —
   * ещё и любого студента потока.
   */
  holds({ kind, refs: { streamId, studentId } }: StreamTaskRef): boolean {
    const isWhole = kind === STREAM_TASK_KINDS.completable;
    return (
      this.streams.some(({ uuid }) => uuid === streamId) ||
      this.students.some(
        (it) => it.uuid === studentId || (isWhole && it.streamId === streamId),
      )
    );
  }

  /** Чьи действия висят дольше часа: их дела всё это время не сверяются. */
  stuck(at: Timestamp): readonly Record<string, string>[] {
    const isStuck = ({ begun }: StreamMark | StudentMark) =>
      begun !== undefined && at - begun.at > HOUR_MS;
    return [
      ...this.streams.filter(isStuck).map(({ uuid }) => ({ streamId: uuid })),
      ...this.students
        .filter(isStuck)
        .map(({ uuid, streamId }) => ({ streamId, studentId: uuid })),
    ];
  }
}
