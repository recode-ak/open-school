import { expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { StudentReportId } from './student-report-id';

// Id записи о дне и неделе студента в polis: по нему повтор узнаётся тем же, стирание
// находит запись, а экран отличает свою. Основание менять нельзя.

it.each([
  ['projectDay', '6d1bd658-8a42-8594-a780-772f3be590fa'],
  ['studentDay', '754ca356-8b16-85a5-bf54-869f843e6190'],
  ['projectWeek', 'd7b7e743-1c26-8832-8bcc-20f680841f7c'],
  ['studentWeek', 'ee27973b-9699-81f9-aaa8-6aa92118caa1'],
] as const)(
  '%s: основание — запись студента, цель и день, значение закреплено',
  (kind, pinned) => {
    const id = (n: number, goal: string, day: string) =>
      StudentReportId[kind](testUuid(n), testUuid(goal), day);

    expect(id(1, 'goal', '2026-12-29')).toBe(pinned);
    const ids = [
      id(1, 'goal', '2026-12-29'),
      id(2, 'goal', '2026-12-29'),
      id(1, 'other', '2026-12-29'),
      id(1, 'goal', '2026-12-28'),
    ];
    expect(new Set(ids).size).toBe(4);
  },
);
