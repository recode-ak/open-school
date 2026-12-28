import { TaskEvents } from '@o-scl/domain/task/contract';
import { F } from 'dmg-core';
import { NotificationDef, PlugShow } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../shared/task-kind.socket';
import { MyTasksScreenDef } from './my-tasks.screen';

/** Вид задачи условного вклада примеров: имён потребителей в Def сервиса нет. */
const SAMPLE_KIND = 'sample.case';

/** Исполнитель примеров. */
const EXECUTOR_ID = '00000000-0000-4000-8000-0000000e0001';

/** Момент открытия задач примеров — 15 дек. 2026, 09:00 UTC. */
const OPENED_AT = Date.UTC(2026, 11, 15, 9);

/** Строка примера: что ждёт (нет — сервис не ответил) и сколько суток (нет — без «ждёт N дн.»). */
type SampleRow = { readonly line?: string; readonly waitDays?: number };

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
        cases: rows.flatMap(({ line }, i) =>
          line === undefined
            ? []
            : [
                {
                  plug: 'sampleTask',
                  key: SAMPLE_KIND,
                  texts: { title: '📌 Задача модуля', notice: line },
                  variants: [],
                  given: { refs: { caseId: keys[i] ?? '' } },
                  take: {},
                  data: {},
                },
              ],
        ),
        total,
      },
    };
  }

  private static key(i: number): string {
    return `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
  }
}

/**
 * Худшая длина строки задачи (CH-01) — как `long` у «Новой задачи»: не короче
 * строки худшего вклада, с хвостом «ждёт N дн.» двузначным.
 */
const LONG_LINE =
  'Абдуллаева-Кенжебаева Айгерим Сериккызы Младшая ждёт решения по задаче «Fullstack JavaScript — осенний поток для начинающих с нуля: вечерняя группа, разбор домашних заданий и менторские созвоны каждую неделю»';

/** Строка задачи со спецсимволами MarkdownV2 — проверка экранирования. */
const MARKDOWN_LINE =
  'Иван_Петров*Студентов[1] ждёт решения по задаче «JS_Core*осень [2026] (вечер)»';

const ROW_FIELDS = v.object({
  kind: v.pipe(v.string(), v.description('Вид задачи — ключ вклада')),
  key: v.pipe(v.string(), v.description('Ключ задачи у владельца')),
  line: v.optional(
    v.pipe(
      v.string(),
      v.description(
        'Что за задача: notice вклада, без него — title; сервис о задаче не ответил — поля нет',
      ),
    ),
  ),
  waitDays: v.optional(
    v.pipe(
      F.int(
        'Сколько календарных дней по зоне получателя задача ждёт — от since вклада; since нет — поля нет',
      ),
      v.minValue(0),
    ),
  ),
});

/**
 * «📋 Задачи ждут тебя» — утренняя сводка сервисного модуля `tasks`: исполнителю
 * одно сообщение о задачах, о которых пора напомнить (`task.task.remindersDue`,
 * задание `remindTasks`). Строку задачи приносит вклад владельца в место «вид
 * задачи» на уведомлении (`notice`, без него — «что случилось»), «ждёт N дн.» —
 * по `since` вклада; вклада или задачи нет — строки нет, не осталось ни одной —
 * сообщения нет; не ответил сервис владельца — на месте строки «Задача: данные не
 * получены», сводка уходит. Одна задача — одна строка, несколько — список (до 10); в
 * конце «Ещё N — в «Моих задачах».» — открытые задачи исполнителя без
 * показанных, показано всё — строки нет. Ссылка «📋 Мои задачи» — на задаче, если она одна,
 * иначе на списке: подпись одна на уведомление. Имён владельцев задач в Def нет:
 * примеры — с условным вкладом.
 */
export const TasksReminderNotificationDef = NotificationDef.define({
  name: 'tasksReminder',
  label: '📋 Задачи ждут тебя',
  description:
    'Утренняя сводка исполнителю: строка на задачу, о которой пора напомнить, сколько она ждёт, сколько ещё открытых задач в «Моих задачах» и ссылка «📋 Мои задачи». Задача одна — одна строка и ссылка на эту задачу.',
  event: TaskEvents.remindersDue,
  recipients: { from: 'payload', fields: ['executorId'] },
  reads: [],
  data: v.object({
    rows: v.pipe(
      v.array(ROW_FIELDS),
      v.minLength(1),
      v.description(
        'Строки сводки по порядку задач события (давние первыми); задачи без вклада или «задачи нет» — строки нет',
      ),
    ),
    cases: v.pipe(
      v.array(PlugShow.schema(TaskKindSocketDef)),
      v.description(
        'Показы вкладов владельцев — по строке на показ; у строки, о которой сервис не ответил, показа нет',
      ),
    ),
    total: v.pipe(
      F.int('Сколько всего открытых задач у исполнителя, и не из сводки'),
      v.minValue(0),
    ),
  }),
  sockets: [{ socket: TaskKindSocketDef, at: 'cases' }],
  links: () => [{ screen: MyTasksScreenDef, label: '📋 Мои задачи' }],
  examples: {
    several: {
      label: 'Несколько задач',
      description:
        'Три задачи: две ждут дни, у третьей момента «ждёт с» нет — без хвоста; открытых задач больше — «Ещё 2».',
      ...SampleReminder.of(
        [
          { line: 'первая задача ждёт решения', waitDays: 4 },
          { line: 'вторая задача ждёт решения', waitDays: 3 },
          { line: 'третья задача, окно закроется через 2 дн' },
        ],
        5,
      ),
    },
    one: {
      label: 'Одна задача',
      description:
        'Одна задача — одна строка «📋 Ждёт тебя: …», других открытых нет; ссылка — на эту задачу.',
      ...SampleReminder.of(
        [{ line: 'первая задача ждёт решения', waitDays: 4 }],
        1,
      ),
    },
    many: {
      label: 'Больше десяти задач',
      description:
        'Двенадцать задач из 14 открытых — первые 10, шапка по показанным, «Ещё 4».',
      ...SampleReminder.of(
        Array.from({ length: 12 }, (_, i) => ({
          line: `задача № ${i + 1} ждёт решения`,
          waitDays: 12 - i,
        })),
        14,
      ),
    },
    noSince: {
      label: 'Без момента «ждёт с»',
      description:
        'У вклада нет since — строка без «ждёт N дн.»; ещё одна открытая задача — «Ещё 1».',
      ...SampleReminder.of([{ line: 'задача ждёт отзыва' }], 2),
    },
    silent: {
      label: 'Сервис о задаче не ответил',
      description:
        'О первой задаче сервис не ответил — «Задача: данные не получены» на её месте, вторая — как обычно.',
      ...SampleReminder.of(
        [{}, { line: 'вторая задача ждёт решения', waitDays: 3 }],
        2,
      ),
    },
    oneSilent: {
      label: 'Одна задача, сервис не ответил',
      description:
        'Единственная задача — «Задача: данные не получены»; ссылка — на эту задачу.',
      ...SampleReminder.of([{}], 1),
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
        'Строки задач со спецсимволами MarkdownV2 — проверка экранирования; показаны все открытые — без «Ещё».',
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
