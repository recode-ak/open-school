/** Задача потока в polis: `key` — предмет задачи у приложения. */
export type StreamTaskRow = {
  readonly taskId: string;
  readonly key: string;
  readonly state: string;
};
