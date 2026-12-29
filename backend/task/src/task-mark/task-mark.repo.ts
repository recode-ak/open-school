import type { TaskMarkAr } from '@o-scl/domain/task';
import type { Repository } from 'dmg-core/app';

/** Порт отметок о задачах: принимает и возвращает Ar (API-03), порядок не обещает. */
export type TaskMarkRepo = Repository<TaskMarkAr> & {
  /** Отметка по UUID. */
  findById(uuid: string): Promise<TaskMarkAr | undefined>;
  /** Отметка человека об этой задаче. */
  findOne(taskId: string, personId: string): Promise<TaskMarkAr | undefined>;
  /** Все отметки человека, и о закрытых задачах. */
  findByPerson(personId: string): Promise<TaskMarkAr[]>;
  /** Отметки всех людей об этих задачах. */
  findByTasks(taskIds: readonly string[]): Promise<TaskMarkAr[]>;
};
