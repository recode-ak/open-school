/** Что правило паузы берёт у агрегата о записи: живая ли она и зачислена ли. */
export type PauseRecord = {
  /** Учится или только зачислен (`StudentAr.isInProgress`). */
  readonly inProgress: boolean;
  /** Зачислен и ещё не начал (`StudentAr.isEnrolled`). */
  readonly enrolled: boolean;
};
