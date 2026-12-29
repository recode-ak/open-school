import {
  GetStreamUcDef,
  GetStudentWaitUcDef,
  STREAM_WAIT_TASK_KINDS,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import type { WaitNoticedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';
import * as v from 'valibot';

type Note = typeof WaitNoticedNotificationDef;

/**
 * Код `waitNoticed` на напоминание ментору о задаче записи
 * (`task.task-mark.reminded`): чего ждёт — по виду задачи
 * (`STREAM_WAIT_TASK_KINDS`), первое ли напоминание — из payload; сутки —
 * `getStudentWait` своей записи от имени человека (уже не ждёт — отказ,
 * вести нет); название потока — от его имени (отказ — без названия: весть
 * важнее названия). Ссылок нет.
 */
export class WaitNoticedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { kind, first } = payload;
    const what = STREAM_WAIT_TASK_KINDS[kind];
    // Получатель есть только у задач записи этих видов (`listCaseWaiters`);
    // иначе — дефект.
    if (what === undefined) {
      throw new Error(`waitNoticed: вид задачи ${kind} — не ожидание записи`);
    }
    const { studentId, streamId } = v.parse(
      StreamTaskRefs.enrollmentRequest,
      payload.refs,
    );
    const wait = await read(GetStudentWaitUcDef, { studentId, what });
    if (!wait.ok) return wait;
    const { days } = wait.value;
    const stream = await read(GetStreamUcDef, { streamId });
    return ok(
      stream.ok
        ? { what, first, days, streamTitle: stream.value.title }
        : { what, first, days },
    );
  }
}
