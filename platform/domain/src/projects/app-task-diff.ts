import type { AppTask, AppTaskClosing } from './app-task-list.types';

/**
 * Что команда меняет в задачах polis: ждали до неё и ждут после — по одному
 * правилу владельца вида, тому же, что у сверки. Пусто — polis звать незачем.
 * То же дело ждут с другого мига — это новое дело: прежнее закрыть, это открыть.
 *
 * @see ./app-task-diff.test.ts
 */
export class AppTaskDiff {
  constructor(
    private readonly before: readonly AppTask[],
    private readonly after: readonly AppTask[],
  ) {}

  /** Больше не ждут — всё одним исходом; входы `closeAppTask`. */
  closing(outcome: AppTaskClosing['outcome']): AppTaskClosing[] {
    return AppTaskDiff.without(this.before, this.after).map(
      ({ kind, key }) => ({ kind, key, outcome }),
    );
  }

  /** Стали ждать; входы `openAppTask`. */
  opening(): AppTask[] {
    return AppTaskDiff.without(this.after, this.before);
  }

  private static without(
    tasks: readonly AppTask[],
    known: readonly AppTask[],
  ): AppTask[] {
    return tasks.filter(
      (task) =>
        !known.some(
          ({ kind, key, since }) =>
            kind === task.kind && key === task.key && since === task.since,
        ),
    );
  }
}
