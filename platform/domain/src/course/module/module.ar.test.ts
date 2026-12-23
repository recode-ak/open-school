import { describe, expect, it } from 'bun:test';
import { toJsonSchema } from 'dmg-core';
import { ModuleAr, ModuleView } from './module.ar';
import {
  MODULE,
  PROJECT_DRAFT,
  PROJECT_PUBLISHED,
  project,
  stored,
} from './module.fixture';

// Перенос `get-visible-for.test.ts` (6) и «фильтрует только корневые проекты»
// из `a-root.test.ts` на `viewFor(canSeeUnpublished)`. Решение
// «видит ли черновики» принимает Policy; Ar отвечает по готовому флагу.

const restore = (...args: Parameters<typeof stored>) =>
  ModuleAr.restore(stored(...args));

describe('ModuleAr.isPublished', () => {
  it('published — опубликован', () => {
    expect(restore('published').isPublished()).toBe(true);
  });

  it.each(['draft', 'archived'] as const)('%s — не опубликован', (status) => {
    expect(restore(status).isPublished()).toBe(false);
  });
});

describe('ModuleAr.viewFor — без права на неопубликованное (гость, студент)', () => {
  it('draft — undefined (get-visible-for: «DRAFT — null»)', () => {
    expect(restore('draft').viewFor(false)).toBeUndefined();
  });

  it('published: только опубликованные проекты, черновые скрыты', () => {
    const ar = restore('published', {
      projects: [project('published'), project('draft')],
    });
    const view = ar.viewFor(false);
    expect(view?.projects.map((p) => p.uuid)).toEqual([PROJECT_PUBLISHED]);
  });
});

describe('ModuleAr.viewFor — с правом на неопубликованное (автор, модератор)', () => {
  it('draft виден целиком («автор видит модуль целиком»)', () => {
    const ar = restore('draft', { projects: [project('published')] });
    const view = ar.viewFor(true);
    expect(view).toBeDefined();
    expect(view?.projects).toHaveLength(1);
  });

  it('published: все проекты, включая черновые', () => {
    const ar = restore('published', {
      projects: [project('published'), project('draft')],
    });
    expect(ar.viewFor(true)?.projects.map((p) => p.uuid)).toEqual([
      PROJECT_PUBLISHED,
      PROJECT_DRAFT,
    ]);
  });
});

describe('ModuleAr.summary', () => {
  it('карточка: uuid, title, description, status, tags — и только они', () => {
    const summary = restore('published', {
      goal: 'Цель',
      projects: [project('published')],
    }).summary();
    expect(summary).toEqual({
      uuid: MODULE,
      title: 'Основы JS',
      description: 'Изучаем синтаксис языка',
      status: 'published',
      tags: ['js', 'web'],
    });
  });
});

// Вклад в снимок контента: проекты `published` в порядке модуля,
// без уроков — их собирает `ModuleSnapshotDqs` (тот же фильтр
// `Status.PUBLISHED`).
describe('ModuleAr.publishedOutline', () => {
  it('только опубликованные проекты: draft и archived исключены', () => {
    const archived = {
      ...project('draft'),
      uuid: '55555555-5555-4555-8555-555555555556',
      status: 'archived' as const,
    };
    const ar = restore('published', {
      projects: [project('published'), project('draft'), archived],
    });
    expect(ar.publishedOutline().map((p) => p.projectId)).toEqual([
      PROJECT_PUBLISHED,
    ]);
  });
});

describe('ModuleView — version обязателен', () => {
  it('JSON Schema выхода требует version, как у урока и шага (MAN-03)', () => {
    const schema = toJsonSchema(ModuleView) as { required?: string[] };
    expect(schema.required).toContain('version');
  });
});
