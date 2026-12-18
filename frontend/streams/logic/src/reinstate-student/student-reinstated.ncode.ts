import { GetStudentProgressUcDef } from '@o-scl/domain/stream/contract';
import type { StudentReinstatedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { StreamEntryNotice } from '../shared/stream-entry-notice';

type Note = typeof StudentReinstatedNotificationDef;

/**
 * Код `studentReinstated`: название потока, ссылка в группу и ссылка на «Моя
 * учёба» — общая часть уведомлений о входе (`StreamEntryNotice`) от имени
 * студента. Своё — прогресс: `module` домена как есть (DOM-18); отказ чтения
 * или ответ без расчётов — данные без `progress`: возврат важнее счётчика.
 * Ментор принял просьбу человека (`onRequest` события) — признак в данных.
 */
export class StudentReinstatedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const entry = await StreamEntryNotice.data(read, payload);
    const progress = await read(GetStudentProgressUcDef, {
      studentId: payload.studentId,
    });
    const module = progress.ok ? progress.value.progress?.module : undefined;
    return ok({
      ...(payload.onRequest === true ? { onRequest: true } : {}),
      ...entry,
      ...(module === undefined
        ? {}
        : { progress: { completed: module.completed, total: module.total } }),
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return StreamEntryNotice.links(payload);
  }
}
