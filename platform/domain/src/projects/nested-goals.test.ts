import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import {
  AddGoalUcDef,
  ImportGoalUcDef,
  ListNestedGoalsUcDef,
  ProjectsModuleDef,
} from './contract';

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

describe('ImportGoalUcDef — перенос прошлой цели внутрь другой', () => {
  const past = {
    projectId: testUuid(2),
    polisId: testUuid(3),
    name: 'Айгерим — учёба',
    result: 'Пройти программу потока',
    managerId: testUuid(4),
    personId: testUuid(5),
    day: '2026-06-02',
    kind: 'study.lesson',
    lessons: [],
  };

  it('операция в модуле одна — та, что знает внешнюю цель', () => {
    const own = ProjectsModuleDef.useCases.filter(
      ({ name }) => name === ImportGoalUcDef.name,
    );
    expect(own).toEqual([ImportGoalUcDef]);
    expect(ProjectsModuleDef.useCases).toContain(ListNestedGoalsUcDef);
  });

  it('уроков может не быть, внешняя цель — по желанию, лишнее поле — отказ', () => {
    expect(v.is(ImportGoalUcDef.input, past)).toBe(true);
    const inside = { ...past, goalId: testUuid(1) };
    expect(v.is(ImportGoalUcDef.input, inside)).toBe(true);
    expect(v.is(ImportGoalUcDef.input, { ...past, quiet: true })).toBe(false);
  });
});
