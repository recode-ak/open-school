import { TaskEvents } from '@o-scl/domain/task/contract';
import { F } from 'dmg-core';
import { NotificationDef, PlugShow } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../shared/task-kind.socket';
import { MyTasksScreenDef } from './my-tasks.screen';

/** Вид дела условного вклада примеров: имён потребителей в Def сервиса нет. */
const SAMPLE_KIND = 'sample.case';

/** Исполнитель примеров. */
const EXECUTOR_ID = '00000000-0000-4000-8000-0000000e0001';

/** Момент открытия задач примеров — 15 дек. 2026, 09:00 UTC. */
const OPENED_AT = Date.UTC(2026, 11, 15, 9);

/** Строка примера: что ждёт и сколько суток (нет — без «ждёт N дн.»). */
type SampleRow = { readonly line: string; readonly waitDays?: number };

/**
 * Пример по строкам: строки, показы условного вклада и payload события с
 * задачей на строку — ключи по номеру строки, порядок — давние первыми.
 */
class SampleReminder {
  private constructor() {}

  static of(rows: readonly SampleRow[], total: number) {
    const keys = rows.map((_, i) => SampleReminder.key(i));
    return {
      payload: {
        executorId: EXECUTOR_ID,
        tasks: keys.map((key, i) => ({
          taskId: SampleReminder.key(100 + i),
          kind: SAMPLE_KIND,
          key,
          refs: { caseId: key },
          openedAt: OPENED_AT,
        })),
        total,
      },
      data: {
        rows: rows.map((row, i) => ({
          kind: SAMPLE_KIND,
          key: keys[i] ?? '',
          ...row,
        })),
        cases: rows.map(({ line }, i) => ({
          plug: 'sampleTask',
          key: SAMPLE_KIND,
          texts: { title: '📌 Дело модуля', notice: line },
          variants: [],
          given: { refs: { caseId: keys[i] ?? '' } },
          take: {},
          data: {},
        })),
        total,
      },
    };
  }

  private static key(i: number): string {
    return `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
  }
}

/**
 * Худшая длина строки дела (CH-01) — как `long` у «Нового дела»: не короче
 * строки худшего вклада, с хвостом «ждёт N дн.» двузначным.
 */
const LONG_LINE =
  'Абдуллаева-Кенжебаева Айгерим Сериккызы Младшая ждёт решения по делу «Fullstack JavaScript — осенний поток для начинающих с нуля: вечерняя группа, разбор домашних заданий и менторские созвоны каждую неделю»';

/** Строка дела со спецсимволами MarkdownV2 — проверка экранирования. */
const MARKDOWN_LINE =
  'Иван_Петров*Студентов[1] ждёт решения по делу «JS_Core*осень [2026] (вечер)»';

const ROW_FIELDS = v.object({
  kind: v.pipe(v.string(), v.description('Вид дела — ключ вклада')),
  key: v.pipe(v.string(), v.description('Ключ дела у владельца')),
  line: v.pipe(
    v.string(),
    v.description('Что за дело: notice вклада, без него — title'),
  ),
  waitDays: v.optional(
    v.pipe(
      F.int(
        'Сколько календарных дней по зоне получателя дело ждёт — от since вклада; since нет — поля нет',
      ),
      v.minValue(0),
    ),
  ),
});

/**
 * «📋 Дела ждут тебя» — утренняя сводка сервисного модуля `tasks`: исполнителю
 * одно сообщение о делах, о которых пора напомнить (`task.task.remindersDue`,
 * задание `remindTasks`). Строку дела приносит вклад владельца в место «вид
 * дела» на уведомлении (`notice`, без него — «что случилось»), «ждёт N дн.» —
 * по `since` вклада; вклада или дела нет — строки нет, не осталось ни одной —
 * сообщения нет. Одно дело — одна строка, несколько — список (до 10); в
 * конце «Ещё N — в «Моих задачах».» — открытые дела исполнителя без
 * показанных, показано всё — строки нет. Ссылка «📋 Мои задачи» — на деле, если оно одно,
 * иначе на списке: подпись одна на уведомление. Имён владельцев дел в Def нет:
 * примеры — с условным вкладом.
 */
export const TasksReminderNotificationDef = NotificationDef.define({
  name: 'tasksReminder',
  label: '📋 Дела ждут тебя',
  description:
    'Утренняя сводка исполнителю: строка на дело, о котором пора напомнить, сколько оно ждёт, сколько ещё открытых дел в «Моих задачах» и ссылка «📋 Мои задачи». Дело одно — одна строка и ссылка на это дело.',
  event: TaskEvents.remindersDue,
  recipients: { from: 'payload', fields: ['executorId'] },
  reads: [],
  data: v.object({
    rows: v.pipe(
      v.array(ROW_FIELDS),
      v.minLength(1),
      v.description(
        'Строки сводки по порядку дел события (давние первыми); дела без вклада или «дела нет» — строки нет',
      ),
    ),
    cases: v.pipe(
      v.array(PlugShow.schema(TaskKindSocketDef)),
      v.description('Показы вкладов владельцев — по строке на показ'),
    ),
    total: v.pipe(
      F.int('Сколько всего открытых дел у исполнителя, и не из сводки'),
      v.minValue(0),
    ),
  }),
  sockets: [{ socket: TaskKindSocketDef, at: 'cases' }],
  links: () => [{ screen: MyTasksScreenDef, label: '📋 Мои задачи' }],
  examples: {
    several: {
      label: 'Несколько дел',
      description:
        'Три дела: два ждут дни, у третьего момента «ждёт с» нет — без хвоста; открытых дел больше — «Ещё 2».',
      ...SampleReminder.of(
        [
          { line: 'первое дело ждёт решения', waitDays: 4 },
          { line: 'второе дело ждёт решения', waitDays: 3 },
          { line: 'третье дело, окно закроется через 2 дн' },
        ],
        5,
      ),
    },
    one: {
      label: 'Одно дело',
      description:
        'Одно дело — одна строка «📋 Ждёт тебя: …», других открытых нет; ссылка — на это дело.',
      ...SampleReminder.of(
        [{ line: 'первое дело ждёт решения', waitDays: 4 }],
        1,
      ),
    },
    many: {
      label: 'Больше десяти дел',
      description:
        'Двенадцать дел из 14 открытых — первые 10, шапка по показанным, «Ещё 4».',
      ...SampleReminder.of(
        Array.from({ length: 12 }, (_, i) => ({
          line: `дело № ${i + 1} ждёт решения`,
          waitDays: 12 - i,
        })),
        14,
      ),
    },
    noSince: {
      label: 'Без момента «ждёт с»',
      description:
        'У вклада нет since — строка без «ждёт N дн.»; ещё одно открытое дело — «Ещё 1».',
      ...SampleReminder.of([{ line: 'дело ждёт отзыва' }], 2),
    },
    long: {
      label: 'Десять длинных строк',
      description:
        'Десять строк худшей длины с двузначным «ждёт N дн.» — проверка лимитов сообщения мессенджера.',
      ...SampleReminder.of(
        Array.from({ length: 10 }, () => ({ line: LONG_LINE, waitDays: 99 })),
        999,
      ),
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Строки дел со спецсимволами MarkdownV2 — проверка экранирования; показаны все открытые — без «Ещё».',
      ...SampleReminder.of(
        [
          { line: MARKDOWN_LINE, waitDays: 4 },
          { line: MARKDOWN_LINE, waitDays: 3 },
        ],
        2,
      ),
    },
  },
});
