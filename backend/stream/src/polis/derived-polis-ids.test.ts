import { expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from './derived-polis-ids';

it('id закреплены: по ним узнаётся уже записанное в polis', () => {
  const ids = new DerivedPolisIds(testUuid(1), testUuid(2));
  const from = Date.UTC(2026, 5, 1);
  expect({
    polis: ids.polisId,
    project: ids.projectId,
    period: ids.periodId(testUuid(3), { from, came: 'self' }),
    restored: ids.periodId(testUuid(3), { from, came: 'unknown' }),
    studentGoal: ids.studentGoalId(testUuid(3), 1),
    studentGoalAgain: ids.studentGoalId(testUuid(3), 2),
    studyGoal: ids.studyGoalId(testUuid(3), testUuid(4), 1),
    studyGoalAgain: ids.studyGoalId(testUuid(3), testUuid(4), 2),
  }).toMatchInlineSnapshot(`
    {
      "period": "4b1b00c9-8a95-8125-a753-6b55acc3a13d",
      "polis": "d4606c0a-e019-86a8-88ac-273654b7d856",
      "project": "6058fde9-656a-8c8c-9cc8-fc542414294f",
      "restored": "a67363d3-455a-818c-953a-3cdc705b34db",
      "studentGoal": "8550ee35-e46a-8c06-b2fd-2b35b9e36161",
      "studentGoalAgain": "5cba3c28-b7d1-8ce6-80b6-9b80de96617f",
      "studyGoal": "1f21d261-cca0-8ba4-88db-513ada349102",
      "studyGoalAgain": "10f33abf-f108-80e6-9b37-96da792954a6",
    }
  `);
  expect(ids.periodId(testUuid(3), { from: from + 1, came: 'unknown' })).toBe(
    ids.periodId(testUuid(3), { from, came: 'unknown' }),
  );
});
