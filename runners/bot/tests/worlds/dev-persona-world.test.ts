import { describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { CORE_EDUCATION_WORLD } from './core-education';
import { extractDevPersonasFromWorld } from './dev-persona-loader';

describe('extractDevPersonasFromWorld', () => {
  test('извлекает персон dev-режима из мира: dev, ментор №2 и студенты', () => {
    const personas = extractDevPersonasFromWorld(CORE_EDUCATION_WORLD);
    expect(personas.length).toBeGreaterThanOrEqual(4);

    const keys = personas.map((p) => p.key);
    expect(keys).toContain('dev');
    expect(keys).toContain('mentor2');
    expect(keys).toContain('andrey');
    expect(keys).toContain('marina');
    expect(keys).toContain('oleg');

    const dev = personas.find((p) => p.key === 'dev');
    expect(dev?.telegramId).toBe(1004);

    const mentor2 = personas.find((p) => p.key === 'mentor2');
    expect(mentor2?.telegramId).toBe(1009);

    const andrey = personas.find((p) => p.key === 'andrey');
    expect(andrey?.telegramId).toBe(1003);
  });
});

describe('мир dev:fixtures и списки школы', () => {
  const uuidOf = (key: string) =>
    CORE_EDUCATION_WORLD.persons?.find((p) => p.key === key)?.uuid;

  // Бот вне production без SCHOOL_*_IDS берёт списки TEST_SCHOOL
  // (`schoolListsOf`); ручная проверка ролей школы в dev:fixtures работает,
  // только пока они совпадают с людьми мира.
  test('менторы и организаторы TEST_SCHOOL — люди мира core-education', () => {
    expect((CORE_EDUCATION_WORLD.mentors ?? []).map(uuidOf)).toEqual(
      TEST_SCHOOL.mentors,
    );
    expect((CORE_EDUCATION_WORLD.organizers ?? []).map(uuidOf)).toEqual(
      TEST_SCHOOL.organizers,
    );
  });

  test('организатор и модератор — персоны для /persona', () => {
    const keys = extractDevPersonasFromWorld(CORE_EDUCATION_WORLD).map(
      (p) => p.key,
    );

    expect(keys).toContain('school-organizer');
    expect(keys).toContain('admin');
  });
});
