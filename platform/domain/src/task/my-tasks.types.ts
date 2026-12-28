import type { TaskAr } from './task/task.ar';

/** Страница «На мне»: число задач, фактическая страница и её задача. */
export type MyTasksSlice = {
  readonly total: number;
  readonly page: number;
  readonly task?: TaskAr;
};
