import { DeterministicId } from '../deterministic-id';

/**
 * Id записи о неделе потока в «Отчётности» polis. Основание менять нельзя: по
 * нему повтор узнаётся той же записью. От дня того же воскресенья
 * (`StreamDayReportId`) отличается: id дней и недель там в одном пространстве.
 */
export const StreamWeekReportId = {
  /** `lastDay` — последний день недели, `ГГГГ-ММ-ДД`. */
  of(streamId: string, lastDay: string): string {
    return new DeterministicId(
      `stream-week-report:${streamId}:${lastDay}`,
    ).uuid();
  },
};
