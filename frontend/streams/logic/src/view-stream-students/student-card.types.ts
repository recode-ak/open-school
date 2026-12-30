/** Запись, которую показывает карточка: адреса прогресса, потока и человека. */
export type Target = {
  readonly studentId: string;
  readonly userId: string;
  readonly streamId: string;
  /** Полис потока; поток не прочитан — нет. */
  readonly polisId?: string;
};
