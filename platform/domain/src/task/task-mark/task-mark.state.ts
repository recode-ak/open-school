import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Вид задачи — `<модуль>.<имя>` модуля-владельца (`stream.groupJoinRequest`).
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

/** Ключ задачи: среди открытых этого вида он один. */
export const TaskKey = F.string('Ключ задачи у владельца');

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
 * Отметка: какая задача polis и какой человек, что и когда ему сказали. Вид и
 * ключ — чтобы запись читалась без polis; `refs` и срока здесь нет, они в polis.
 */
export const TaskMarkState = v.object({
  ...BaseEntityFields,
  taskId: F.uuid('задачи в polis'),
  personId: F.uuid('человека'),
  kind: TaskKind,
  key: TaskKey,
  toldAt: v.optional(F.timestamp('когда сказали о новой задаче')),
  remindedAt: v.optional(F.timestamp('когда последний раз напомнили')),
  expiredAt: v.optional(F.timestamp('когда сказали, что срок вышел')),
});

export type TaskMarkState = v.InferOutput<typeof TaskMarkState>;

/**
 * Задача для исполнителя — выход `listMyTasks` и строка сводки. `openedAt` — с
 * какого мига задача ждёт у владельца.
 */
export const TaskView = v.object({
  taskId: F.uuid('задачи'),
  kind: TaskKind,
  key: TaskKey,
  refs: TaskRefs,
  openedAt: F.timestamp('открытия задачи'),
});

export type TaskView = v.InferOutput<typeof TaskView>;

/**
 * Исход закрытия задачи:
 * - `done` — решена;
 * - `declined` — исполнитель отказался;
 * - `expired` — срок задачи вышел;
 * - `cancelled` — владелец снял задачу.
 */
export const TaskOutcome = F.picklist(
  ['done', 'declined', 'expired', 'cancelled'],
  'Исход задачи',
);

export type TaskOutcome = v.InferOutput<typeof TaskOutcome>;
