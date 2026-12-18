import type { PausesCount } from './pauses-in-stream.types';

/**
 * Положение учёбы записи — что сказать человеку строкой статуса. У `idle` и
 * `longIdle` — дни без занятий, начало счёта (`from`, момент — когда счёт не
 * от последнего занятия, К-5а) и последний день паузы нынешнего простоя
 * (`pauseLastDay`); у `paused` — последний день идущей паузы (`lastDay`).
 * Дни — `ГГГГ-ММ-ДД` дня школы.
 */
export type StudyStatusLine = {
  readonly kind:
    | 'onTrack'
    | 'idle'
    | 'slowPace'
    | 'longIdle'
    | 'awaitsOutcome'
    | 'paused';
  readonly days?: number;
  readonly from?: number;
  readonly pauseLastDay?: string;
  readonly lastDay?: string;
};

/**
 * Строки статуса записи из данных экрана: положение (у живой записи),
 * паузы в потоке (у любой, где они были, К-11) и последнее занятие (у живой,
 * если занятия были).
 */
export type StudyStatusData = {
  readonly status?: StudyStatusLine;
  readonly pauses?: PausesCount;
  readonly lastActivity?: { readonly hours: number };
};

/** Пауза записи для строки статуса — поля `PauseState` чтения прогресса. */
export type StudyPauseState = PausesCount & {
  readonly current?: { readonly lastDay: string };
};
