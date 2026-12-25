import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Вид задачи — `<модуль>.<имя>` модуля-владельца задачи (`stream.groupJoinRequest`).
 * Словарь видов живёт у владельца, модуль задач видит только форму строки.
 */
export const TaskKind = v.pipe(
  v.string(),
  v.regex(
    /^[a-z][a-z0-9-]*\.[a-z][a-zA-Z0-9]*$/,
    'Вид задачи — <модуль>.<имя>',
  ),
  v.description('Вид задачи: модуль-владелец и имя задачи'),
);

/**
 * Статус задачи:
 * - `open` — задача ждёт исполнителя;
 * - `closed` — задача ушла: решена или снята владельцем.
 */
export const TaskStatus = F.picklist(['open', 'closed'], 'Статус задачи');

export type TaskStatus = v.InferOutput<typeof TaskStatus>;

/**
 * Исход закрытой задачи:
 * - `done` — задача решена;
 * - `declined` — исполнитель отказался;
 * - `expired` — срок задачи вышел;
 * - `cancelled` — владелец снял задачу.
 */
export const TaskOutcome = F.picklist(
  ['done', 'declined', 'expired', 'cancelled'],
  'Исход задачи',
);

export type TaskOutcome = v.InferOutput<typeof TaskOutcome>;

/**
 * Идентификаторы владельца задачи: по ним UI дочитывает карточку у владельца.
 * Форму значения знает владелец вида (`StreamTaskRefs`), модуль задач — нет.
 */
export const TaskRefs = v.pipe(
  v.record(v.string(), v.string()),
  v.description('Идентификаторы владельца задачи'),
);

export type TaskRefs = v.InferOutput<typeof TaskRefs>;

/**
 * Entity задачи — конверт задачи: вид, ключ у владельца, его идентификаторы,
 * исполнитель и статус. Момент открытия — `createdAt`: отдельного поля нет,
 * возраст задачи считается от первого появления. Срок задачи (`expiresAt`)
 * передаёт владелец; `remindedAt` — отметка последнего напоминания. Оба
 * необязательны: записи без них разбираются как есть.
 */
export const TaskState = v.object({
  ...BaseEntityFields,
  kind: TaskKind,
  key: F.string('Ключ задачи у владельца'),
  refs: TaskRefs,
  executorId: F.uuid('исполнителя'),
  status: TaskStatus,
  outcome: v.optional(TaskOutcome),
  closedAt: v.optional(F.timestamp('закрытия')),
  expiresAt: v.optional(F.timestamp('до когда задача ждёт')),
  remindedAt: v.optional(
    F.timestamp('когда последний раз напомнили исполнителю'),
  ),
});

export type TaskState = v.InferOutput<typeof TaskState>;

/**
 * Задача для исполнителя — выход `listMyTasks`: конверт без статуса и
 * исполнителя (исполнитель — сам вызывающий, задача открыта). `openedAt` —
 * момент первого появления задачи (`createdAt`).
 */
export const TaskView = v.object({
  taskId: F.uuid('задачи'),
  kind: TaskKind,
  key: TaskState.entries.key,
  refs: TaskRefs,
  openedAt: F.timestamp('открытия задачи'),
});

export type TaskView = v.InferOutput<typeof TaskView>;
