import {
  MarkStreamTopicFinishedErDef,
  type StreamAr,
  type StreamModuleDef,
  StreamTopicTitle,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Def = typeof MarkStreamTopicFinishedErDef;

/**
 * Тема завершённого потока: на `stream.completed` переименовывает
 * тему с «🏁 » в начале. Ссылку берёт только из состояния потока — чужие темы
 * не трогает. Тема другого чата (`foreign`, смена группы) — привязка
 * снимается без события; прочий отказ порта — тема прежняя, реакция `ok`.
 */
export class MarkStreamTopicFinishedEr extends ReactionFromDef<
  Def,
  StreamDeps
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(MarkStreamTopicFinishedErDef, deps, module);
  }

  protected async react(event: ReactionEnvelopeOf<Def>, uow: UnitOfWork) {
    const { streams, topics } = this.resolve;
    const stream = await streams.findById(event.payload.streamId);
    const handle = stream?.topicPlace()?.topic;
    if (stream === undefined || handle === undefined) return ok();
    const renamed = await topics.rename(
      handle,
      StreamTopicTitle.of(stream.view().title).finished(),
    );
    if (renamed.ok) return ok();
    if (renamed.error.reason === 'foreign') {
      return this.releaseForeign(stream, uow);
    }
    // Handle в лог не пишем: в нём id группы. Записи нет — тему снимет Job по сроку.
    this.resolve.app.logger.warn(
      this.def.name,
      'Тема потока не переименована — остаётся прежней',
      { streamId: stream.uuid, reason: renamed.error.reason },
    );
    return ok();
  }

  /**
   * Тема принадлежит другому чату: привязка снимается, удаления и
   * `topicRemovedAt` нет — выпускники остаются до пересмотра.
   */
  private async releaseForeign(stream: StreamAr, uow: UnitOfWork) {
    const released = stream.releaseTopic(this.now());
    if (!released.ok) return released;
    uow.register(stream, this.resolve.streams);
    return ok();
  }
}
