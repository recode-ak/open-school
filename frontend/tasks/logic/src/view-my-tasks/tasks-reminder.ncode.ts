import { ServiceSilent } from '@o-scl/fe-app';
import {
  MyTasksScreenDef,
  TaskKindSocketDef,
  type TasksReminderNotificationDef,
} from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type PlugShowOf,
  type PlugsPort,
} from 'dmg-ui';
import { TasksReminderErrors } from './tasks-reminder.errors';
import { WaitingDays } from './waiting-days';

type Note = typeof TasksReminderNotificationDef;
type Data = NotificationDataOf<Note>;
type Row = Data['rows'][number];

/**
 * Код утренней сводки «📋 Задачи ждут тебя»: показы вкладов вида задачи по
 * порядку задач события задач (`given` — `refs` задачи, давние первыми), чтение —
 * от имени получателя. Строка — `notice` вклада, без него «что случилось»;
 * «ждёт N дн.» — календарные дни по зоне получателя от `take.since` вклада
 * (нет — без дней). Вида нет среди вкладов или вклад ответил «задачи нет» —
 * строки нет; не осталось ни одной — отказ `TASKS_REMINDER_EMPTY`: пустой
 * сводка не уходит, в логе — `warn` с кодом (задачи решили между прогоном и
 * доставкой). Вклад бросил `ServiceSilent` — строка без `line`: сводка уходит
 * (отметка «напомнили» уже стоит, второй не будет); прочий бросок — наружу.
 * Ссылка «📋 Мои задачи» — на задаче, если строка одна, иначе на
 * списке. Имён владельцев задач код не знает. Часы — `now`, у сборки —
 * системные.
 *
 * @see ./tasks-reminder.ncode.test.ts
 */
export class TasksReminderNotificationCode extends NotificationCode<Note> {
  constructor(private readonly now: () => number = Date.now) {
    super();
  }

  override async load({
    payload,
    plugs,
    place,
  }: NotificationLoadContext<Note>): Promise<Result<Data, DomainError>> {
    const kinds = plugs.keys(TaskKindSocketDef);
    const waiting = new WaitingDays(place.timeZone, this.now());
    const rows: Row[] = [];
    const cases: Data['cases'] = [];
    for (const { kind, key, refs } of payload.tasks) {
      if (!kinds.includes(kind)) continue;
      const shown = await TasksReminderNotificationCode.shown(
        plugs,
        kind,
        refs,
      );
      if (shown === 'silent') {
        rows.push({ kind, key });
        continue;
      }
      if (shown === undefined) continue;
      const line = shown.texts.notice ?? shown.texts.title;
      if (line === undefined) continue;
      const { since } = shown.take;
      rows.push({
        kind,
        key,
        line,
        ...(since === undefined ? {} : { waitDays: waiting.since(since) }),
      });
      cases.push(shown);
    }
    if (rows.length === 0) return err(TasksReminderErrors.EMPTY.make());
    return ok({ rows, cases, total: payload.total });
  }

  /** Показ вклада; задачи нет — `undefined`, сервис о ней не ответил — `silent`. */
  private static async shown(
    plugs: PlugsPort,
    kind: string,
    refs: Readonly<Record<string, string>>,
  ): Promise<PlugShowOf<typeof TaskKindSocketDef> | 'silent' | undefined> {
    try {
      return await plugs.show(TaskKindSocketDef, kind, { refs });
    } catch (fault) {
      if (fault instanceof ServiceSilent) return 'silent';
      throw fault;
    }
  }

  override links({ rows }: Data): readonly Address[] {
    const [only, ...rest] = rows;
    return only !== undefined && rest.length === 0
      ? [MyTasksScreenDef.at({ kind: only.kind, key: only.key })]
      : [MyTasksScreenDef.at({})];
  }
}
