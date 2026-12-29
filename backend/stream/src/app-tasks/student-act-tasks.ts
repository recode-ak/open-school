import {
  STREAM_TASK_KINDS,
  type StreamAr,
  type StreamPolisStep,
  type StudentAr,
  StudentFinishDcs,
  StudentTasks,
} from '@o-scl/domain/stream';
import { GroupParticipantId } from '../group-participant/group-participant-id';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import type { StreamDeps } from '../stream.module';
import { TaskSteps } from './task-steps';

/**
 * Дела людей за начатым действием студента — шагами того же действия. Чем оно
 * кончится, видно на копии записи; повтор считает так же и получает те же шаги.
 *
 * @see ../student/student-tasks.wiring.test.ts
 */
export class StudentActTasks {
  constructor(
    private readonly deps: Pick<
      StreamDeps,
      'polis' | 'participants' | 'schoolId'
    >,
  ) {}

  async steps(
    stream: StreamAr,
    student: StudentAr,
  ): Promise<readonly StreamPolisStep[]> {
    // Записи, которую polis ещё не подтвердил, для людей не было
    const before = student.isUnconfirmed() ? undefined : student;
    const after = student.copy();
    new StudentFinishDcs(stream, after).finish();
    const { polisId } = new DerivedPolisIds(this.deps.polis.id, stream.uuid);
    const { closing, opening } = new StudentTasks(stream, polisId).change(
      before,
      after,
      StudentTasks.actor(student, student.begun()?.by),
    );
    const joined = after.isInProgress() && before?.isInProgress() !== true;
    const outsider = joined ? await this.outsider(student.view().userId) : [];
    return TaskSteps.of({ closing: [...closing, ...outsider], opening });
  }

  /** Учёба — основание быть в группе: решать об участнике больше нечего. */
  private async outsider(userId: string) {
    const key = GroupParticipantId.of(this.deps.schoolId, userId);
    const participant = await this.deps.participants.findById(key);
    if (!participant?.isOutsider()) return [];
    const { groupOutsider: kind } = STREAM_TASK_KINDS;
    return [{ kind, key, outcome: 'cancelled' as const }];
  }
}
