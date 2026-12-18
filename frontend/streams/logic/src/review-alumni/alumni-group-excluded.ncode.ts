import {
  GetGroupRequestLinkUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
} from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import {
  type AlumniGroupExcludedNotificationDef,
  SchoolHubScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof AlumniGroupExcludedNotificationDef;

/**
 * Код `alumniGroupExcluded`: от имени получателя — название потока
 * (`getStream`), день выпуска — `completedAt` записи из payload
 * (`getStudentProgress`, по зоне получателя — `place`; поля нет — дня нет) и ссылка «попроситься обратно»
 * (`getGroupRequestLink`). Отказ любого чтения — данные без поля: сообщение о
 * выводе уходит в любом случае. Ссылка на экран — хаб школы.
 *
 * @see ./alumni-group-excluded.ncode.test.ts
 */
export class AlumniGroupExcludedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read, place }: NotificationLoadContext<Note>) {
    const { streamId, studentId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const progress = await read(GetStudentProgressUcDef, { studentId });
    const link = await read(GetGroupRequestLinkUcDef, {});
    // Только `completedAt`: у старой записи без него `graduatedAt` домена —
    // `updatedAt`, а после «Убрать» это сегодня — неправда о человеке.
    const graduatedAt = progress.ok
      ? progress.value.student.completedAt
      : undefined;
    const requestUrl = link.ok ? link.value.requestUrl : undefined;
    return ok({
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      ...(graduatedAt === undefined
        ? {}
        : { graduatedDay: LocalZone.of(place.timeZone).dayOf(graduatedAt) }),
      ...(requestUrl === undefined ? {} : { requestUrl }),
    });
  }

  override links(
    _data: unknown,
    _payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [SchoolHubScreenDef.at({})];
  }
}
