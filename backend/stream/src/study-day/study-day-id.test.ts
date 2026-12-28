import { describe, expect, it } from 'bun:test';
import { StudyDayId } from './study-day-id';

// Учебный день — одна запись на поток и день: id выводится из них. По нему
// перезапуск школы узнаёт, что сводка уже ушла, поэтому значение закреплено:
// другое основание — и в день выкатки люди получат вторую сводку.

const STREAM = 'a0000000-0000-4000-8000-000000000001';
const OTHER_STREAM = 'a0000000-0000-4000-8000-000000000002';
const DAY = '2026-12-29';

describe('StudyDayId — id учебного дня', () => {
  it('основание закреплено: известные поток и день дают прежний id', () => {
    expect(StudyDayId.of(STREAM, DAY)).toBe(
      'a0751cfb-cbab-8ce0-b15f-f6178166bfa3',
    );
  });

  it('другой день или другой поток — другой id', () => {
    const id = StudyDayId.of(STREAM, DAY);

    expect(StudyDayId.of(STREAM, '2026-12-28')).not.toBe(id);
    expect(StudyDayId.of(OTHER_STREAM, DAY)).not.toBe(id);
  });
});
