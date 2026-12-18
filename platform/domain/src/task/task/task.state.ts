import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Вид задачи — `<модуль>.<имя>` модуля-владельца дела (`stream.groupJoinRequest`).
 * Словарь видов живёт у владельца, модуль задач видит только форму строки.
 */
export const TaskKind = v.pipe(
  v.string(),
  v.regex(
    /^[a-z][a-z0-9-]*\.[a-z][a-zA-Z0-9]*$/,
    'Вид задачи — <модуль>.<имя>',
  ),
  v.description('Вид задачи: модуль-владелец и имя дела'),
);

/**
 * Статус задачи:
 * - `open` — дело ждёт исполнителя;
 * - `closed` — дело ушло: решено или снято владельцем.
 */
export const TaskStatus = F.picklist(['open', 'closed'], 'Статус задачи');

export type TaskStatus = v.InferOutput<typeof TaskStatus>;

/**
 * Исход закрытой задачи:
 * - `done` — дело решено;
 * - `declined` — исполнитель отказался;
 * - `expired` — срок дела вышел;
 * - `cancelled` — владелец снял дело.
 */
export const TaskOutcome = F.picklist(
  ['done', 'declined', 'expired', 'cancelled'],
  'Исход задачи',
);

export type TaskOutcome = v.InferOutput<typeof TaskOutcome>;

/**
 * Идентификаторы владельца дела: по ним UI дочитывает карточку у владельца.
 * Форму значения знает владелец вида (`StreamTaskRefs`), модуль задач — нет.
 */
export const TaskRefs = v.pipe(
  v.record(v.string(), v.string()),
  v.description('Идентификаторы владельца дела'),
);

export type TaskRefs = v.InferOutput<typeof TaskRefs>;

/**
 * Entity задачи — конверт дела: вид, ключ у владельца, его идентификаторы,
 * исполнитель и статус. Момент открытия — `createdAt`: отдельного поля нет,
 * возраст дела считается от первого появления. Срок дела (`expiresAt`)
 * передаёт владелец; `remindedAt` — отметка последнего напоминания. Оба
 * необязательны: записи без них разбираются как есть.
 */
export const TaskState = v.object({
  ...BaseEntityFields,
  kind: TaskKind,
  key: F.string('Ключ дела у владельца'),
  refs: TaskRefs,
  executorId: F.uuid('исполнителя'),
  status: TaskStatus,
  outcome: v.optional(TaskOutcome),
  closedAt: v.optional(F.timestamp('закрытия')),
  expiresAt: v.optional(F.timestamp('до когда дело ждёт')),
  remindedAt: v.optional(
    F.timestamp('когда последний раз напомнили исполнителю'),
  ),
});

export type TaskState = v.InferOutput<typeof TaskState>;

/**
 * Задача для исполнителя — выход `listMyTasks`: конверт без статуса и
 * исполнителя (исполнитель — сам вызывающий, задача открыта). `openedAt` —
 * момент первого появления дела (`createdAt`).
 */
export const TaskView = v.object({
  taskId: F.uuid('задачи'),
  kind: TaskKind,
  key: TaskState.entries.key,
  refs: TaskRefs,
  openedAt: F.timestamp('открытия задачи'),
});

export type TaskView = v.InferOutput<typeof TaskView>;
