import { DayWorkTitles, People } from '@o-scl/fe-app';
import {
  StreamCompareScreenDef,
  type StreamDaySummaryNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StreamDaySummaryNotificationDef;
type Payload = NotificationPayloadOf<Note>;

/**
 * Код `streamDaySummary`: кто и где — из события (к доставке день уже мог
 * пойти дальше), имена — чтением. Отказ чтения — имён нет, сводка уходит.
 * Сколько строк поместится, решает вид. Ссылка — студенты потока.
 *
 * @see ./stream-day-summary.ncode.test.ts
 */
export class StreamDaySummaryNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamTitle, day, total, studiedYesterday, studied, absent } =
      payload;
    const people = await People.readOrNone(
      read,
      [...studied, ...absent].map((row) => row.userId),
    );
    /** Строка события — в строку сводки: имя вместо идентификаторов. */
    const named = <T extends Payload['studied' | 'absent'][number]>({
      studentId: _studentId,
      userId,
      place,
      ...row
    }: T) => {
      const name = people.nameOf(userId);
      return {
        ...row,
        ...(name === undefined ? {} : { name }),
        ...(place === undefined ? {} : { place: DayWorkTitles.place(place) }),
      };
    };
    return ok({
      streamTitle,
      day,
      total,
      studiedYesterday,
      studied: studied.map(named),
      absent: absent.map(named),
    });
  }

  override links(_data: NotificationDataOf<Note>, { streamId }: Payload) {
    return [StreamCompareScreenDef.at({ streamId })];
  }
}
