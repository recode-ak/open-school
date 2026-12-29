import { DayWorkTitles, People } from '@o-scl/fe-app';
import {
  StreamCompareScreenDef,
  type StreamWeekSummaryNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StreamWeekSummaryNotificationDef;
type Payload = NotificationPayloadOf<Note>;

/**
 * Код `streamWeekSummary`: кто и что — из события (к доставке учёба уже пошла
 * дальше), имена — чтением. Отказ чтения — имён нет, сводка уходит. Сколько
 * строк поместится, решает вид. Ссылка — студенты потока.
 *
 * @see ./stream-week-summary.ncode.test.ts
 */
export class StreamWeekSummaryNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const {
      studyDayId: _studyDayId,
      streamId: _streamId,
      mentorId: _mentorId,
      absent,
      weak,
      others,
      paused,
      ...week
    } = payload;
    const people = await People.readOrNone(
      read,
      [...absent, ...weak, ...others, ...paused].map((row) => row.userId),
    );
    const nameOf = ({ userId }: { userId: string }) => {
      const name = people.nameOf(userId);
      return name === undefined ? {} : { name };
    };
    /** Строка события — в строку сводки: имя вместо идентификаторов. */
    const named = <T extends Payload['absent' | 'others'][number]>({
      studentId: _studentId,
      userId,
      place,
      ...row
    }: T) => ({
      ...row,
      ...nameOf({ userId }),
      ...(place === undefined ? {} : { place: DayWorkTitles.place(place) }),
    });
    return ok({
      ...week,
      absent: absent.map(named),
      weak: weak.map(named),
      others: others.map(named),
      paused: paused.map(nameOf),
    });
  }

  override links(_data: NotificationDataOf<Note>, { streamId }: Payload) {
    return [StreamCompareScreenDef.at({ streamId })];
  }
}
