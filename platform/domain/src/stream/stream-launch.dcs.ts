import { ok, type RejectOf, type Result, type Timestamp } from 'dmg-core';
import type { StreamAr, StreamArDef } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import { StudentStartDcs, type StudentStartError } from './student-start.dcs';

/** Отказ запуска: поток не в наборе; остальное — сбой выдачи первого шага студентам. */
export type StreamLaunchError =
  | RejectOf<typeof StreamArDef, 'activate'>
  | StudentStartError;

/**
 * Запуск потока: `stream.activate`, затем учёба каждого
 * студента (`StudentStartDcs`). Отказ
 * потока оставляет студентов нетронутыми; порядок собирает сервис.
 */
export class StreamLaunchDcs {
  constructor(
    private readonly stream: StreamAr,
    private readonly students: readonly StudentAr[],
  ) {}

  /**
   * Запускает поток от имени `by` и возвращает изменённых студентов — их регистрирует
   * вызывающий. Первого шага в потоке нет — поток активен, студенты не меняются.
   */
  launch(
    by: string,
    at: Timestamp,
  ): Result<readonly StudentAr[], StreamLaunchError> {
    const activated = this.stream.activate(by, at);
    if (!activated.ok) return activated;
    const changed: StudentAr[] = [];
    for (const student of this.students) {
      const started = new StudentStartDcs(this.stream, student).start(at);
      if (!started.ok) return started;
      if (started.value) changed.push(student);
    }
    return ok(changed);
  }
}
