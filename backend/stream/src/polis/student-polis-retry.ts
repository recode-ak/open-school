import {
  STUDY_LESSON,
  type StreamAr,
  type StudentAr,
} from '@o-scl/domain/stream';
import { RetryLog, type RetryOutcome } from './retry-log';
import { StudentPolisAct } from './student-polis-act';
import type { StudentPolisActPort } from './student-polis-act.types';

/**
 * Повтор начатого действия студента: завершить, снять или оставить ждать.
 *
 * @see ../student/job/finish-polis-steps.job.test.ts
 */
export class StudentPolisRetry {
  constructor(private readonly port: StudentPolisActPort) {}

  /** В обеих очередях: операция, которая ещё идёт, сначала закончит. */
  retry(
    stream: StreamAr,
    student: StudentAr,
    log: RetryLog,
  ): Promise<RetryOutcome> {
    const { taskTurns } = this.port.deps;
    return taskTurns.run('tasks', () =>
      taskTurns.run(STUDY_LESSON, () => this.retryInTurn(stream, student, log)),
    );
  }

  private async retryInTurn(
    stream: StreamAr,
    student: StudentAr,
    log: RetryLog,
  ): Promise<RetryOutcome> {
    const { deps, createUow } = this.port;
    const act = new StudentPolisAct(this.port);
    const polis = await act.read(stream);
    if (!polis.ok) return log.unclear('getPolis', polis.error);
    // Время вызова — до вызова; конфликт версий — действие довели без нас
    student.noteCall(deps.app.clock());
    const noted = createUow();
    noted.register(student, deps.students);
    if (!(await noted.commit()).ok) return 'skipped';

    const steps = { stream, student, polis: polis.value };
    const outcome = await act.repeat(steps);
    if (outcome.kind === 'silent') {
      return log.unclear(outcome.step, outcome.error);
    }
    if (outcome.kind === 'refused') {
      const { step, error, isDecided } = outcome;
      // После решающего действие состоялось: снимать нечего, остальное дошлём
      if (isDecided || !RetryLog.isSettled(error)) {
        return log.waits(step, error);
      }
      log.refused(step, error);
      // Отказ — этому вызову: первый мог пройти
      const recorded = await act.isRecorded(steps);
      if (!recorded.ok) return log.unclear('getParticipants', recorded.error);
      if (!recorded.value) {
        const { title: streamTitle } = stream.view();
        const told = { streamTitle, reason: act.reason(error) };
        return (await act.cancel(student, told)).ok ? 'settled' : 'skipped';
      }
      const rest = await act.resume(steps);
      if (rest.kind !== 'done') return log.unclear(rest.step, rest.error);
    }
    const uow = createUow();
    uow.register(student, deps.students);
    return (await uow.commit()).ok ? 'settled' : 'skipped';
  }
}
