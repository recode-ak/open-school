import type {
  ListMyTasksUcDef,
  MyTasksPage,
} from '@o-scl/domain/task/contract';
import type { MyTasksScreenDef, TaskKindSocketDef } from '@o-scl/ui';
import type { InputOf } from 'dmg-core';
import type { DataOf, LoadContext, PlugShowOf } from 'dmg-ui';

type Screen = typeof MyTasksScreenDef;

/** Чтение UC «Моих задач»: только то, что объявлено в `reads` экрана. */
export type MyTasksRead = LoadContext<Screen>['read'];

/** Показ вкладов места «вид задачи» загрузки экрана. */
export type MyTasksPlugs = LoadContext<Screen>['plugs'];

/** Первое чтение `listMyTasks`: страница адреса и, по ссылке «▶️ К задаче», задача. */
export type FirstRead = InputOf<typeof ListMyTasksUcDef>;

/** Задача страницы — так её отдаёт `listMyTasks`. */
export type MyTask = NonNullable<MyTasksPage['task']>;

/** Показ вклада владельца в место «вид задачи». */
export type TaskCase = PlugShowOf<typeof TaskKindSocketDef>;

/** Карточка задачи в данных экрана. */
export type MyTaskCard = NonNullable<DataOf<Screen>['card']>;

/**
 * Задача страницы с ответом вклада её вида: показ — задача ждёт; вида нет среди
 * вкладов места — `other` (карточка «реши по сообщению»).
 */
export type ShownTask = {
  readonly task: MyTask;
  readonly shown: TaskCase | 'other';
};

/**
 * Страница «Моих задач» без задач, на которые вклад ответил «задачи нет»: число
 * задач, фактическая страница и задача страницы с показом; задач нет — без задачи.
 */
export type ShownPage = {
  readonly total: number;
  readonly page: number;
  readonly shown?: ShownTask;
};
