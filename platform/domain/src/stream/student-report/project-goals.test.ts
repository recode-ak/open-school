import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { ProjectGoals } from './project-goals';

// Цели учебных проектов записи: вернувшийся студент получает новую цель на тот
// же проект, записи идут в неё, а прежние остаются его.

const PROJECT = testUuid('project');
const [OLD, NEW] = [testUuid('old'), testUuid('new')];
const goals = new ProjectGoals([
  {
    goalId: testUuid('goal-1'),
    closed: true,
    projects: [{ projectId: PROJECT, goalId: OLD, closed: true }],
  },
  {
    goalId: testUuid('goal-2'),
    projects: [{ projectId: PROJECT, goalId: NEW }],
  },
] as never);

describe('ProjectGoals', () => {
  it('цель проекта — последняя; проекта без цели нет', () => {
    expect(goals.latest(PROJECT)).toBe(NEW);
    expect(goals.latest(testUuid('other'))).toBeUndefined();
  });

  it('проект узнаётся и по прежней цели, чужая цель — нет', () => {
    expect(goals.projectOf(OLD)).toBe(PROJECT);
    expect(goals.projectOf(testUuid('goal-1'))).toBeUndefined();
  });
});
