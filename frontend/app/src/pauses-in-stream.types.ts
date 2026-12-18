/** Счёт пауз записи в потоке — поля `PauseState` чтений домена. */
export type PausesCount = {
  readonly count: number;
  readonly days: number;
  readonly termDays: number;
};
