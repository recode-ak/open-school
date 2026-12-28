import { TasksReminderNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { SILENT_TASK } from './silent-task';

type Data = NotificationDataOf<typeof TasksReminderNotificationDef>;
type Row = Data['rows'][number];

/** Сколько строк задач в сводке; остальные — в «Ещё N». */
const SHOWN_ROWS = 10;

/**
 * Текст утренней сводки по строкам данных (выпавшие задачи код уже убрал).
 * Строка — «<строка задачи> — ждёт N дн.», дней нет или 0 — без хвоста. Одна
 * задача — «📋 Ждёт тебя: <строка>.» с одной точкой в конце. Сервис о задаче не
 * ответил — на месте строки `SILENT_TASK`. Несколько —
 * шапка с числом показанных строк, до 10 строк «• …». Последней строкой —
 * «Ещё N — в «Моих задачах».»: N — все открытые задачи исполнителя (`total`)
 * без показанных; показано всё — строки нет.
 */
class ReminderText {
  private constructor() {}

  static of({ rows, total }: Data): string {
    const shown = rows.slice(0, SHOWN_ROWS);
    const [only, ...rest] = shown;
    const head =
      only !== undefined && rest.length === 0
        ? [`📋 Ждёт тебя:${ReminderText.only(only)}`]
        : [
            `📋 Ждут тебя — ${shown.length} ${ReminderText.cases(shown.length)}:`,
            '',
            ...shown.map((row) => `• ${ReminderText.row(row)}`),
          ];
    const more = total - shown.length;
    return [
      ...head,
      ...(more > 0 ? ['', `Ещё ${more} — в «Моих задачах».`] : []),
    ].join('\n');
  }

  /** Хвост шапки одной задачи: предложение, а не ответил сервис — своя строка. */
  private static only(row: Row): string {
    return row.line === undefined
      ? `\n${SILENT_TASK}`
      : ` ${ReminderText.sentence(ReminderText.row(row))}`;
  }

  private static row({ line = SILENT_TASK, waitDays }: Row): string {
    return waitDays === undefined || waitDays === 0
      ? line
      : `${line} — ждёт ${waitDays} дн.`;
  }

  /** Точка в конце одна, даже если строка кончается сокращением «дн.». */
  private static sentence(line: string): string {
    return line.endsWith('.') ? line : `${line}.`;
  }

  /** «задачи» или «задач»: в шапке от 2 до 10 строк. */
  private static cases(count: number): string {
    return count <= 4 ? 'задачи' : 'задач';
  }
}

/**
 * «📋 Задачи ждут тебя» в беседе: текст сводки по строкам задач; кнопка — ссылка
 * «📋 Мои задачи» из Def (на задаче, если она одна, — выбирает код).
 */
export const TasksReminderView = NotificationPresenter.for(
  TasksReminderNotificationDef,
  (data) => ReminderText.of(data),
);
