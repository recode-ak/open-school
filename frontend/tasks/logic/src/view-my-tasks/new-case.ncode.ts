import { ServiceSilent } from '@o-scl/fe-app';
import {
  MyTasksScreenDef,
  type NewCaseNotificationDef,
  TaskKindSocketDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof NewCaseNotificationDef;

/**
 * Код «📋 Новая задача»: показ вклада вида задачи из события задач (`given` —
 * `refs` задачи), чтение — от имени получателя; строка — `notice` вклада, без
 * него «что случилось». Вида нет среди вкладов места — без вызова вклада;
 * вклад ответил «задачи нет» — данных без строки. Вклад бросил `ServiceSilent` —
 * сообщение уходит с признаком `silent`: о задаче человек узнаёт сразу, а не
 * когда сервис оживёт; прочий бросок — наружу. Ссылка — «Мои задачи» на
 * этой задаче: вид и ключ из события. Имён владельцев задач код не знает.
 *
 * @see ./new-case.ncode.test.ts
 */
export class NewCaseNotificationCode extends NotificationCode<Note> {
  override async load({
    payload,
    plugs,
  }: NotificationLoadContext<Note>): Promise<
    Result<NotificationDataOf<Note>, DomainError>
  > {
    const { kind, refs } = payload;
    if (!plugs.keys(TaskKindSocketDef).includes(kind)) return ok({});
    try {
      const shown = await plugs.show(TaskKindSocketDef, kind, { refs });
      if (shown === undefined) return ok({});
      return ok({ line: shown.texts.notice ?? shown.texts.title, case: shown });
    } catch (fault) {
      if (fault instanceof ServiceSilent) return ok({ silent: true });
      throw fault;
    }
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [MyTasksScreenDef.at({ kind: payload.kind, key: payload.key })];
  }
}
