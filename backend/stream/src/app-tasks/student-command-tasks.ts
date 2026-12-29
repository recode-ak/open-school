import { StudentTasks } from '@o-scl/domain/stream';
import type { CoreError, Result } from 'dmg-core';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { CommandTasks } from './command-tasks';
import type {
  StudentCommandTasksPort,
  StudentMove,
} from './student-command-tasks.types';

/**
 * Дела вслед за переменой записи студента (`StudentTasks`); перемена решена, но
 * ещё не записана: отказ — и школа не пишет ничего.
 *
 * @see ../student/student-tasks.wiring.test.ts
 */
export class StudentCommandTasks {
  constructor(private readonly port: StudentCommandTasksPort) {}

  follow({
    stream,
    before,
    after,
    by,
  }: StudentMove): Promise<Result<void, CoreError>> {
    const ids = new DerivedPolisIds(this.port.deps.polis.id, stream.uuid);
    const rule = new StudentTasks(stream, ids.polisId);
    const actor = StudentTasks.actor(after, by);
    return new CommandTasks(this.port).apply(rule.change(before, after, actor));
  }
}
