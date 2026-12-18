import { TasksReminderNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

type Data = NotificationDataOf<typeof TasksReminderNotificationDef>;
type Row = Data['rows'][number];

/** Сколько строк дел в сводке; остальные — «и ещё N». */
const SHOWN_ROWS = 10;

/**
 * Текст утренней сводки по строкам данных (выпавшие дела код уже убрал).
 * Строка — «<строка дела> — ждёт N дн.», дней нет или 0 — без хвоста. Одно
 * дело — «📋 Ждёт тебя: <строка>.» с одной точкой в конце. Несколько —
 * шапка с числом и склонением, до 10 строк «• …», за ними «и ещё N — в
 * «Моих задачах»», и «Всего в «Моих задачах»: N.» по всем открытым делам.
 */
class ReminderText {
  private constructor() {}

  static of({ rows, total }: Data): string {
    const [only, ...rest] = rows;
    if (only !== undefined && rest.length === 0) {
      const line = ReminderText.row(only);
      return `📋 Ждёт тебя: ${line.endsWith('.') ? line : `${line}.`}`;
    }
    const hidden = rows.length - SHOWN_ROWS;
    return [
      `📋 Ждут тебя — ${rows.length} ${ReminderText.cases(rows.length)}:`,
      '',
      ...rows.slice(0, SHOWN_ROWS).map((row) => `• ${ReminderText.row(row)}`),
      ...(hidden > 0 ? [`и ещё ${hidden} — в «Моих задачах»`] : []),
      '',
      `Всего в «Моих задачах»: ${total}.`,
    ].join('\n');
  }

  private static row({ line, waitDays }: Row): string {
    return waitDays === undefined || waitDays === 0
      ? line
      : `${line} — ждёт ${waitDays} дн.`;
  }

  /** «дело», «дела», «дел» — по двум последним цифрам. */
  private static cases(count: number): string {
    const tail = count % 100;
    if (tail > 10 && tail < 20) return 'дел';
    const last = tail % 10;
    if (last === 1) return 'дело';
    if (last >= 2 && last <= 4) return 'дела';
    return 'дел';
  }
}

/**
 * «📋 Дела ждут тебя» в беседе: текст сводки по строкам дел; кнопка — ссылка
 * «📋 Мои задачи» из Def (на деле, если оно одно, — выбирает код).
 */
export const TasksReminderView = NotificationPresenter.for(
  TasksReminderNotificationDef,
  (data) => ReminderText.of(data),
);
