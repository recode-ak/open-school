import {
  RemoveStreamTopicsJobDef,
  type StreamAr,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

/**
 * Удаление тем по сроку: выборка `findTopicsDue` отдаёт потоки, чей
 * `topic.removeAt` наступил, порт удаляет тему, `markTopicRemoved` ставит факт
 * и публикует `topicRemoved`. Своя UoW на поток: сбой записи одного не
 * обрывает обход. Тема другого чата (`foreign`) — привязка снимается без
 * удаления; прочий отказ порта — следующий прогон повторит.
 */
export class RemoveStreamTopicsJob extends JobFromDef<
  typeof RemoveStreamTopicsJobDef,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(RemoveStreamTopicsJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const due = await this.resolve.streams.findTopicsDue(this.now());
    return job.forEach(due, (stream, uow) => this.removeTopic(stream, uow));
  }

  private async removeTopic(stream: StreamAr, uow: UnitOfWork) {
    const { streams, topics } = this.resolve;
    const at = this.now();
    const handle = stream.topicPlace()?.topic;
    // Выборка отдаёт потоки с темой; ветка нужна лишь типу `string | undefined`.
    if (handle === undefined) return ok();
    const removed = await topics.remove(handle);
    if (removed.ok) {
      const marked = stream.markTopicRemoved(at);
      if (!marked.ok) return marked;
      uow.register(stream, streams);
      return ok();
    }
    if (removed.error.reason === 'foreign') {
      const released = stream.releaseTopic(at);
      if (!released.ok) return released;
      uow.register(stream, streams);
      return ok();
    }
    // Handle не в логе: в нём id группы. Записи нет — повтор в следующий прогон.
    this.resolve.app.logger.warn(
      this.def.name,
      'Тема потока не удалена — повтор в следующий прогон',
      { streamId: stream.uuid, reason: removed.error.reason },
    );
    return ok();
  }
}
