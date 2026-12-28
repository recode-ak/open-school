import { DayWorkTitles, People } from '@o-scl/fe-app';
import {
  DAY_SUMMARY_ROWS,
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

/**
 * Код `streamDaySummary`: кто и что — из события (к доставке день уже мог
 * пойти дальше), имена — чтением. Предел строк — один на сегодняшних и
 * вчерашних, сегодняшние важнее; остаток — числом. Отказ чтения — имён нет,
 * сводка уходит. Ссылка — студенты потока.
 *
 * @see ./stream-day-summary.ncode.test.ts
 */
export class StreamDaySummaryNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamTitle, day, total, students } = payload;
    const studied = students.flatMap(({ userId, work }) =>
      work === undefined ? [] : [{ userId, work }],
    );
    const late = students.flatMap(({ userId, yesterday }) =>
      yesterday === undefined ? [] : [{ userId, yesterday }],
    );
    const today = studied.slice(0, DAY_SUMMARY_ROWS);
    const yesterday = late.slice(0, DAY_SUMMARY_ROWS - today.length);
    const people = await People.readOrNone(read, [
      ...new Set([...today, ...yesterday].map((row) => row.userId)),
    ]);
    const named = (userId: string) => {
      const name = people.nameOf(userId);
      return name === undefined ? {} : { name };
    };
    return ok({
      streamTitle,
      day,
      total,
      studied: studied.length,
      today: today.map(({ userId, work }) => ({
        ...named(userId),
        work: DayWorkTitles.clean(work),
      })),
      todayRest: studied.length - today.length,
      yesterday: yesterday.map(({ userId, yesterday }) => ({
        ...named(userId),
        yesterday,
      })),
      yesterdayRest: late.length - yesterday.length,
    });
  }

  override links(
    _data: NotificationDataOf<Note>,
    { streamId }: NotificationPayloadOf<Note>,
  ) {
    return [StreamCompareScreenDef.at({ streamId })];
  }
}
