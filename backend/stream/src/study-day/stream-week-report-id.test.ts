import { expect, it } from 'bun:test';
import { StreamDayReportId } from './stream-day-report-id';
import { StreamWeekReportId } from './stream-week-report-id';

// Id записи недели потока в polis. Основание менять нельзя: повтор стал бы
// второй записью.

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';

it('основание — stream-week-report:<поток>:<воскресенье>, значение закреплено', () => {
  const id = StreamWeekReportId.of(STREAM, '2027-01-03');

  expect(id).toBe('ee54e391-52ea-8be4-b6b7-b6355a540ae0');
  expect(id).not.toBe(StreamDayReportId.of(STREAM, '2027-01-03'));
});
