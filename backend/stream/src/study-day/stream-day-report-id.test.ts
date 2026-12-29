import { describe, expect, it } from 'bun:test';
import { StreamDayReportId } from './stream-day-report-id';

// Id записи дня в polis: по нему повтор узнаётся тем же, а стирание находит
// запись. Основание менять нельзя.

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';

describe('StreamDayReportId', () => {
  it('основание — stream-day-report:<поток>:<день>, значение закреплено', () => {
    expect(StreamDayReportId.of(STREAM, '2026-12-29')).toBe(
      'd7fcf261-b2cd-873f-9546-856a6927d6ec',
    );
  });
});
