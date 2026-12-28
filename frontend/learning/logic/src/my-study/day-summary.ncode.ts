import { DayWorkTitles } from '@o-scl/fe-app';
import { type DaySummaryNotificationDef, StudyHubScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof DaySummaryNotificationDef;

/**
 * Код `daySummary`: всё посчитано в событии, здесь — только чистые названия.
 * Дочитывать нельзя: к доставке студент мог заниматься дальше, а сводка
 * говорит о дне до 22:00. Ссылка — учёба в потоке.
 *
 * @see ./day-summary.ncode.test.ts
 */
export class DaySummaryNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    const { streamTitle, day, work, average, yesterday } = payload;
    return ok({
      streamTitle,
      day,
      ...(work === undefined ? {} : { work: DayWorkTitles.clean(work) }),
      ...(average === undefined ? {} : { average }),
      ...(yesterday === undefined ? {} : { yesterday }),
    });
  }

  override links(
    _data: NotificationDataOf<Note>,
    { streamId }: NotificationPayloadOf<Note>,
  ) {
    return [StudyHubScreenDef.at({ streamId })];
  }
}
