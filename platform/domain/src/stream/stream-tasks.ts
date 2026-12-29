import {
  type AppTask,
  type AppTaskClosing,
  AppTaskDiff,
} from '@o-scl/domain/projects/contract';
import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { SchoolDay } from './school-day';
import type { StreamAr } from './stream/stream.ar';
import { StreamHoldsDqs } from './stream-holds.dqs';
import type { PolisTask } from './stream-holds.types';
import { StreamMembersDqs } from './stream-members.dqs';
import { STREAM_TASK_KINDS } from './stream-tasks.const';
import type { StudentAr } from './student/student.ar';
import type { TaskChange } from './task-change.types';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Правило «что ждёт» по самому потоку — одно для команд, сверки и реакции: оба
 * дела у его ментора. Текст видят все участники полиса.
 *
 * @see ./stream-tasks.test.ts
 */
export class StreamTasks {
  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly place: {
      readonly polisId: string;
      readonly day: SchoolDay;
    },
  ) {}

  startDue(at: Timestamp): AppTask[] {
    const { stream } = this;
    const { day } = this.place;
    if (!stream.isStartDue(day, at)) return [];
    const since = stream.startDueAt(day);
    const { startDue: kind } = STREAM_TASK_KINDS;
    return [this.task({ kind, text: 'Запустить поток', since })];
  }

  /**
   * Завершать пора, когда завершить уже ничто не помешает: `tasks` — все задачи
   * полиса, и закрытые. Час после последнего исхода ждём: окна отзывов
   * открываются следом за ним.
   */
  completable(
    {
      students,
      tasks,
    }: {
      readonly students: readonly ReadonlyAr<StudentAr>[];
      readonly tasks: readonly PolisTask[];
    },
    at: Timestamp,
  ): AppTask[] {
    const ended = this.settledAt(students);
    const holds = new StreamHoldsDqs(tasks, at);
    if (ended === undefined || at < ended + HOUR_MS) return [];
    if (!holds.isEmpty()) return [];
    const { completable: kind } = STREAM_TASK_KINDS;
    const since = Math.max(ended, holds.lastClosedAt() ?? ended);
    return [this.task({ kind, text: 'Завершить поток', since })];
  }

  /**
   * Последний исход или уход; ещё учатся, ждут решения или начато действие — нет:
   * задачи полиса можно и не читать.
   */
  settledAt(students: readonly ReadonlyAr<StudentAr>[]): Timestamp | undefined {
    const { stream } = this;
    const isBegun = [stream, ...students].some((it) => it.begun());
    if (isBegun || !new StreamMembersDqs(stream, students).completable()) {
      return undefined;
    }
    return Math.max(...students.flatMap((it) => it.endedAt() ?? []));
  }

  /** Поток запускают: «Запустить поток» решено. */
  launch(at: Timestamp): readonly AppTaskClosing[] {
    return new AppTaskDiff(this.startDue(at), []).closing('done');
  }

  /** Старт перенесли — тихо: ментор сделал это сам. `before` — ждало до правки. */
  reschedule(before: readonly AppTask[], at: Timestamp): TaskChange {
    const diff = new AppTaskDiff(before, this.startDue(at));
    return {
      closing: diff.closing('cancelled'),
      opening: diff.opening().map((task) => ({ ...task, quiet: true })),
    };
  }

  private task({
    kind,
    text,
    since,
  }: Pick<AppTask, 'kind' | 'text'> & { readonly since: Timestamp }): AppTask {
    const { uuid: streamId } = this.stream;
    return {
      ...{ kind, text, since },
      key: streamId,
      refs: { streamId },
      personIds: [this.stream.mentorId()],
      polisId: this.place.polisId,
    };
  }
}
