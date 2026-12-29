import {
  type AppTask,
  type AppTaskClosing,
  AppTaskDiff,
} from '@o-scl/domain/projects/contract';
import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import { STREAM_TASK_KINDS } from './stream-tasks.const';
import type { StudentAr } from './student/student.ar';
import { StudentIdleFacts } from './student-idle-facts';
import type { StudentTaskActor } from './student-tasks.types';
import type { OpeningTask, TaskChange } from './task-change.types';

const { studyStalled, studentIdle } = STREAM_TASK_KINDS;

/**
 * Правило «что ждёт» по записи студента — одно для команд, обхода простоя и
 * сверки. Дела лежат в полисе потока, текст видят все участники — имён в нём
 * нет. «Учёба стоит» решает сам студент, остальное — ментор потока.
 *
 * @see ./student-tasks.test.ts
 */
export class StudentTasks {
  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly polisId: string,
  ) {}

  waiting(student: ReadonlyAr<StudentAr>): AppTask[] {
    const facts = StudentIdleFacts.of(this.stream, student);
    const { awaitsOutcome } = facts;
    const { enrollmentRequest, returnRequest, outcomeDue } = STREAM_TASK_KINDS;
    const idle = student.idleNotices(facts);
    return [
      ...this.task(student, {
        kind: enrollmentRequest,
        text: 'Разобрать заявку в поток',
        since: student.waitingSince('enrollment', awaitsOutcome),
      }),
      ...this.task(student, {
        kind: returnRequest,
        text: 'Решить, вернуть ли студента в поток',
        since: student.waitingSince('return', awaitsOutcome),
      }),
      ...this.task(student, {
        kind: studyStalled,
        text: 'Решить, как быть с учёбой',
        since: idle.student,
      }),
      ...this.task(student, {
        kind: studentIdle,
        text: 'Спросить студента, нужна ли помощь',
        since: idle.mentor,
      }),
      ...this.task(student, {
        kind: outcomeDue,
        text: 'Поставить итог студенту',
        since: student.waitingSince('outcome', awaitsOutcome),
      }),
    ];
  }

  /**
   * Чем команда меняет дела: `before` — запись до неё, новой записи нет. Дело
   * решил тот, кто его исполняет, — `done`, иначе — `cancelled`.
   */
  change(
    before: ReadonlyAr<StudentAr> | undefined,
    after: ReadonlyAr<StudentAr>,
    by: StudentTaskActor,
  ): TaskChange {
    const waited = before === undefined ? [] : this.waiting(before);
    const diff = new AppTaskDiff(waited, this.waiting(after));
    return {
      closing: [
        ...diff.closing('cancelled').map((task) => ({
          ...task,
          ...(StudentTasks.executor(task.kind) === by && {
            outcome: 'done' as const,
          }),
        })),
        ...this.uncompletable(before, after),
      ],
      opening: diff.opening().map((task) => this.opening(task, after, by)),
    };
  }

  /**
   * Запись снова держит поток — завершить его нельзя. Открыто ли «Завершить
   * поток», школа не знает: закрыть незнакомое polis позволяет.
   */
  private uncompletable(
    before: ReadonlyAr<StudentAr> | undefined,
    after: ReadonlyAr<StudentAr>,
  ): AppTaskClosing[] {
    const held = before !== undefined && !before.isTerminal();
    if (held || after.isTerminal() || !this.stream.isRunning()) return [];
    const { completable: kind } = STREAM_TASK_KINDS;
    return [{ kind, key: this.stream.uuid, outcome: 'cancelled' }];
  }

  /**
   * Тихо — тому, кто открыл дело себе сам, и тому, кого тот же обход
   * предупредил о записи «перестал учиться»: одно сообщение он уже получил.
   */
  private opening(
    task: AppTask,
    student: ReadonlyAr<StudentAr>,
    by: StudentTaskActor,
  ): OpeningTask {
    const whom = StudentTasks.executor(task.kind);
    const isIdle = task.kind === studyStalled || task.kind === studentIdle;
    const isWarned = isIdle && student.lapseWarnedAt(whom) === task.since;
    return whom === by || isWarned ? { ...task, quiet: true } : task;
  }

  /** Кто решил: сам студент, ментор или обход — у него человека нет. */
  static actor(
    student: ReadonlyAr<StudentAr>,
    by: string | undefined,
  ): StudentTaskActor {
    if (by === undefined) return 'app';
    return student.isOwnedBy(by) ? 'student' : 'mentor';
  }

  private static executor(kind: string): 'student' | 'mentor' {
    return kind === studyStalled ? 'student' : 'mentor';
  }

  private task(
    student: ReadonlyAr<StudentAr>,
    {
      kind,
      text,
      since,
    }: {
      readonly kind: string;
      readonly text: string;
      readonly since: Timestamp | undefined;
    },
  ): AppTask[] {
    if (since === undefined) return [];
    const { uuid: studentId, userId, streamId } = student.view();
    const isOwn = StudentTasks.executor(kind) === 'student';
    return [
      {
        ...{ kind, text, since },
        key: studentId,
        refs: { studentId, userId, streamId },
        personIds: [isOwn ? userId : this.stream.mentorId()],
        polisId: this.polisId,
      },
    ];
  }
}
