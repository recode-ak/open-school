import { ok, type Result, type Timestamp } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import { StreamLaunchDcs } from './stream-launch.dcs';
import type { StudentAr } from './student/student.ar';

/**
 * Завершение начатого действия потока, когда polis его подтвердил, — моментом
 * и автором из «начатого»: операция и разбор завершают одинаково. `students` —
 * записи потока, нужны запуску; пока поток начат, новых не появится.
 *
 * @see ./stream-finish.dcs.test.ts
 */
export class StreamFinishDcs {
  constructor(
    private readonly stream: StreamAr,
    private readonly students: readonly StudentAr[],
  ) {}

  /**
   * Возвращает изменённых студентов: их регистрирует вызывающий. `removeAt` —
   * когда завершённому потоку удалят тему.
   */
  finish(removeAt: Timestamp): readonly StudentAr[] {
    const finished = this.transition(removeAt);
    if (finished.ok) return finished.value;
    // biome-ignore lint/plugin: ERR-01: недостижимо — возможность перехода проверена при `begin`, а статус начатого потока не меняется
    throw new Error(`Поток ${this.stream.uuid}: начатое не завершается`);
  }

  private transition(
    removeAt: Timestamp,
  ): Result<readonly StudentAr[], unknown> {
    const { stream, students } = this;
    const begun = stream.begun();
    if (begun === undefined) {
      // biome-ignore lint/plugin: ERR-01: недостижимо — завершают только начатый поток
      throw new Error(`Поток ${stream.uuid}: завершать нечего`);
    }
    const { action, at, by } = begun;
    switch (action) {
      case 'create':
        stream.confirmCreate();
        return ok([]);
      case 'activate':
        return new StreamLaunchDcs(stream, students).launch(by, at);
      case 'complete': {
        const completed = stream.complete(by, at, removeAt);
        return completed.ok ? ok([]) : completed;
      }
    }
  }
}
