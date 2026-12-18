/**
 * Что делать с замком тяжёлого прогона:
 * - `held` — замок уже держит процесс-предок (внешний `flock` или обёртка выше): команда идёт без нового захвата;
 * - `take` — взять замок и запустить команду под ним;
 * - `none` — `flock` нет в PATH: команда без замка, с предупреждением.
 */
export type LockPlan = 'held' | 'take' | 'none';

/** Чтение файла `/proc`; `undefined` — файла нет (процесс вышел, не Linux) */
export type ProcReader = (path: string) => string | undefined;

/** Файл замка: устройство и inode — так его называет `/proc/locks` */
export interface LockFileId {
  major: number;
  minor: number;
  inode: number;
}
