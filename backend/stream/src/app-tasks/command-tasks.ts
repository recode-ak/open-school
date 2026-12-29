import {
  AppTaskCloser,
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import type { TaskChange } from '@o-scl/domain/stream';
import {
  type CoreError,
  CoreErrors,
  err,
  ok,
  type Result,
  SystemCaller,
} from 'dmg-core';
import type { ActPolisPort } from '../polis/act-polis.types';

/**
 * Дела, которые меняет команда без «начато», — до записи школы: лишние закрыть,
 * новые открыть. polis молчит — отказ, повтор пройдёт; прочий отказ — строка в
 * журнале, дело исправит часовая сверка. Зовёт приложение, а не человек: права
 * проверила сама операция.
 *
 * @see ../student/student-tasks.wiring.test.ts
 */
export class CommandTasks {
  constructor(private readonly port: ActPolisPort) {}

  async apply({
    closing,
    opening,
  }: TaskChange): Promise<Result<void, CoreError>> {
    const { op, deps, trace } = this.port;
    const app = new SystemCaller(op.ref);
    const { logger } = deps.app;
    const { name } = op.ref;
    const closer = new AppTaskCloser({
      close: (task) => deps.facades.call(CloseAppTaskUcDef, task, app, trace),
      ...{ logger, name },
    });
    if (!(await closer.close(closing)).ok) return CommandTasks.silent();
    for (const task of opening) {
      const res = await deps.facades.call(OpenAppTaskUcDef, task, app, trace);
      if (res.ok) continue;
      const { code } = res.error;
      if (code === CoreErrors.SERVICE_UNAVAILABLE.code) {
        return CommandTasks.silent();
      }
      const { kind, key } = task;
      const text = 'polis не открыл дело — недостающее заведёт сверка';
      logger.error(name, text, { kind, key, code });
    }
    return ok();
  }

  private static silent(): Result<never, CoreError> {
    return err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }));
  }
}
