import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { ReportGoals } from './report-goals';

// Цели записей о дне: вернувшийся студент получает новую цель с оставшимися
// проектами, записи идут в неё, а прежние остаются его.

const [DONE, BOTH, NEXT] = [
  testUuid('done'),
  testUuid('both'),
  testUuid('next'),
];
const [OLD_GOAL, NEW_GOAL] = [testUuid('goal-1'), testUuid('goal-2')];
const [OLD, NEW] = [testUuid('old'), testUuid('new')];
const goals = new ReportGoals([
  {
    goalId: OLD_GOAL,
    closed: true,
    projects: [
      { projectId: DONE, goalId: testUuid('done-goal'), closed: true },
      { projectId: BOTH, goalId: OLD, closed: true },
    ],
  },
  {
    goalId: NEW_GOAL,
    projects: [
      { projectId: BOTH, goalId: NEW },
      { projectId: NEXT, goalId: testUuid('next-goal') },
    ],
  },
]);

describe('ReportGoals', () => {
  it('цель проекта — последняя; проекта без цели нет', () => {
    expect(goals.ofProject(BOTH)).toBe(NEW);
    expect(goals.ofProject(testUuid('other'))).toBeUndefined();
  });

  it.each([
    ['проект есть только в прежней — прежняя', [DONE], OLD_GOAL],
    ['проект в обеих — новая', [BOTH], NEW_GOAL],
    ['шаги и до ухода, и после — новая', [DONE, NEXT], NEW_GOAL],
    ['часть проектов без цели — по остальным', [testUuid('x'), DONE], OLD_GOAL],
    ['ни у одного проекта цели нет', [testUuid('x')], undefined],
  ])('цель студента: %s', (_name, projectIds, expected) => {
    expect(goals.ofStudent(projectIds)).toBe(expected);
  });
});
