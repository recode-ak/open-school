import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { StudyHubScreenDef } from '@o-scl/ui';
import type { Address, ReadPort } from 'dmg-ui';
import type {
  StreamEntryData,
  StreamEntryPayload,
  StreamEntryReads,
} from './stream-entry-notice.types';

/**
 * Общая часть уведомлений студенту о входе в поток (заявка принята, возврат):
 * название потока (`getStream` по `streamId`) и ссылка в группу
 * (`getGroupInvite`) читаются от имени студента. Отказ чтения не отменяет
 * уведомление: поля нет, представление пишет текст без него. Ссылка — «Моя
 * учёба» с записью этого потока.
 */
export class StreamEntryNotice {
  private constructor() {}

  /** Данные уведомления: каждое поле — если его чтение удалось. */
  static async data(
    read: ReadPort<StreamEntryReads>,
    payload: StreamEntryPayload,
  ): Promise<StreamEntryData> {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    const invite = await read(GetGroupInviteUcDef, {});
    const inviteUrl = invite.ok ? invite.value.inviteUrl : undefined;
    return {
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      ...(inviteUrl === undefined ? {} : { inviteUrl }),
    };
  }

  /** Ссылка уведомления — «Моя учёба» с записью потока из payload. */
  static links(payload: StreamEntryPayload): readonly Address[] {
    return [StudyHubScreenDef.at({ streamId: payload.streamId })];
  }
}
