import { DayWorkTitles, ProgramTitle } from '@o-scl/fe-app';
import { StudyHubScreenDef, type WeekSummaryNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof WeekSummaryNotificationDef;

/**
 * Код `weekSummary`: всё посчитано в событии, здесь — только чистые названия.
 * Дочитывать нельзя: к доставке студент мог заниматься дальше, а сводка
 * говорит о прошедшей неделе. Ссылка — учёба в потоке.
 *
 * @see ./week-summary.ncode.test.ts
 */
export class WeekSummaryNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    const {
      studyDayId: _studyDayId,
      streamId: _streamId,
      studentId: _studentId,
      userId: _userId,
      finishedProjects,
      place,
      ...week
    } = payload;
    return ok({
      ...week,
      finishedProjects: finishedProjects.map(({ number, title }) => ({
        number,
        title: ProgramTitle.clean(title),
      })),
      ...(place === undefined ? {} : { place: DayWorkTitles.place(place) }),
    });
  }

  override links(
    _data: NotificationDataOf<Note>,
    { streamId }: NotificationPayloadOf<Note>,
  ) {
    return [StudyHubScreenDef.at({ streamId })];
  }
}
