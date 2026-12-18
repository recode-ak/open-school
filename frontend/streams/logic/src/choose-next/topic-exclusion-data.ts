import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import {
  SchoolHubScreenDef,
  StreamNextScreenDef,
  type TopicGroupExcluded,
  type TopicGroupExcludedNotificationDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import type { Address, NotificationLoadContext } from 'dmg-ui';

/** Чтение уведомления: у обоих поводов одно чтение — `getStream`. */
type Read = NotificationLoadContext<
  typeof TopicGroupExcludedNotificationDef
>['read'];

/**
 * Данные и ссылки сообщения о выводе из группы после удаления темы потока —
 * одни у двух поводов (`topicGroupExcluded`, `topicGroupExcludedOnChoice`):
 * название и день завершения потока по зоне получателя (`getStream`); потока
 * не прочитать — отказ: без названия сообщения нет. Ссылки — «🤔 Что дальше?»
 * этого потока и хаб школы.
 */
export class TopicExclusionData {
  private constructor() {}

  static async load(
    read: Read,
    streamId: string,
    timeZone: string,
  ): Promise<Result<TopicGroupExcluded, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const { title, completedAt } = stream.value;
    return ok({
      streamTitle: title,
      ...(completedAt === undefined
        ? {}
        : { endedDay: LocalZone.of(timeZone).dayOf(completedAt) }),
    });
  }

  static links(streamId: string): readonly Address[] {
    return [StreamNextScreenDef.at({ streamId }), SchoolHubScreenDef.at({})];
  }
}
