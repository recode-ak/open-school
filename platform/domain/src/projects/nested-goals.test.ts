import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { AddGoalUcDef, ProjectsModuleDef } from './contract';

const goal = {
  goalId: testUuid(1),
  projectId: testUuid(2),
  name: 'Сайт-визитка',
  result: 'Пройти учебный проект',
};

describe('AddGoalUcDef — временный договор вложенных целей', () => {
  it('операция — в модуле «Проекты»', () => {
    expect(ProjectsModuleDef.useCases).toContain(AddGoalUcDef);
  });

  it('вход — как у polis: лишнее поле — отказ', () => {
    expect(v.is(AddGoalUcDef.input, goal)).toBe(true);
    expect(v.is(AddGoalUcDef.input, { ...goal, quiet: true })).toBe(false);
    expect(v.is(AddGoalUcDef.input, { ...goal, goalId: undefined })).toBe(
      false,
    );
  });
});
