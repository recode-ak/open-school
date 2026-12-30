import {
  CreateStreamTopicErDef,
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

type Def = typeof CreateStreamTopicErDef;

/**
 * Тема нового потока: на `stream.created` порт создаёт тему, ссылка
 * пишется в поток (событие `topicAttached` — повод приветствия). Название —
 * `StreamTopicTitle` по названию потока; нужна ли тема, решает `StreamAr.wantsTopic` —
 * повтор факта и завершённый к доставке поток порт не зовут. Сбой порта —
 * поток без темы: реакция `ok` с предупреждением, записи нет.
 *
 * Порт создаёт тему секунды, и запись за ним может не пройти: реакцию
 * повторят, а узнать у Telegram о созданной теме нельзя — Bot API тем не
 * перечисляет. Поэтому ссылка до удачной записи помнится здесь: повтор
 * привязывает ту же тему, а ненужную уже — удаляет. Процесс упал между
 * созданием и записью или кончились попытки — тема остаётся в группе ничьей.
 */
export class CreateStreamTopicEr extends ReactionFromDef<Def, StreamDeps> {
  /** Созданные темы, ссылка на которые ещё не записана: uuid потока → handle. */
  private readonly unsaved = new Map<string, string>();

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CreateStreamTopicErDef, deps, module);
  }

  /** Запись прошла — помнить ссылку незачем. */
  override async handleUnclaimed(event: ReactionEnvelopeOf<Def>) {
    const res = await super.handleUnclaimed(event);
    if (res.ok) this.unsaved.delete(event.payload.streamId);
    return res;
  }

  protected async react(event: ReactionEnvelopeOf<Def>, uow: UnitOfWork) {
    const { streamId } = event.payload;
    const { streams } = this.resolve;
    const stream = await streams.findById(streamId);
    if (stream === undefined || !stream.wantsTopic()) {
      await this.dropUnneeded(streamId, stream);
      return ok();
    }
    const handle = this.unsaved.get(streamId) ?? (await this.create(stream));
    if (handle === undefined) return ok();
    this.unsaved.set(streamId, handle);
    const attached = stream.attachTopic(handle, this.now());
    if (!attached.ok) return attached;
    uow.register(stream, streams);
    return ok();
  }

  /** Новая тема; порт отказал — предупреждение и `undefined`. */
  private async create(stream: StreamAr): Promise<string | undefined> {
    const created = await this.resolve.topics.create(
      StreamTopicTitle.of(stream.view().title).text(),
    );
    if (created.ok) return created.value;
    this.warn(
      'Тема потока не создана — поток остаётся без темы',
      stream.uuid,
      created.error.reason,
    );
    return undefined;
  }

  /** Удаляет тему прошлой попытки, если она не привязана к потоку. */
  private async dropUnneeded(streamId: string, stream: StreamAr | undefined) {
    const handle = this.unsaved.get(streamId);
    if (handle === undefined || handle === stream?.topicPlace()?.topic) return;
    const removed = await this.resolve.topics.remove(handle);
    if (removed.ok) return;
    this.warn(
      'Ненужная тема потока не удалена — удалите её в группе',
      streamId,
      removed.error.reason,
    );
  }

  /** Причина и ссылка на поток: handle темы в лог не пишем — в нём id группы. */
  private warn(message: string, streamId: string, reason: string): void {
    const { logger } = this.resolve.app;
    logger.warn(this.def.name, message, { streamId, reason });
  }
}
