import { DeterministicId } from '../deterministic-id';

/**
 * Id записи итога дня потока в «Отчётности» polis. Основание менять нельзя: по
 * нему повтор узнаётся той же записью, а стирание её находит. Записи о дне
 * студента — `StudentReportId`.
 */
export const StreamDayReportId = {
  /** `day` — день школы, `ГГГГ-ММ-ДД`. */
  of(streamId: string, day: string): string {
    return new DeterministicId(`stream-day-report:${streamId}:${day}`).uuid();
  },
};
