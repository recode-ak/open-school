import { expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { StudentReportId } from './student-report-id';

// Id записи о дне студента в polis: по нему повтор узнаётся тем же, стирание
// находит запись, а экран отличает свою. Основание менять нельзя.

it('основание — запись студента, цель и день, значение закреплено', () => {
  const id = (n: number, goal: string, day: string) =>
    StudentReportId.of(testUuid(n), testUuid(goal), day);

  expect(id(1, 'goal', '2026-12-29')).toBe(
    '6d1bd658-8a42-8594-a780-772f3be590fa',
  );
  const ids = [
    id(1, 'goal', '2026-12-29'),
    id(2, 'goal', '2026-12-29'),
    id(1, 'other', '2026-12-29'),
    id(1, 'goal', '2026-12-28'),
  ];
  expect(new Set(ids).size).toBe(4);
});
