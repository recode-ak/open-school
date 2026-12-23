import { describe, expect, it } from 'bun:test';
import { LessonAr } from './lesson.ar';
import { LESSON, STEP_1, STEP_2, stored } from './lesson.fixture';

// Перенос `a-root.test.ts`: `getVisibleFor` (6) на `viewFor(canSeeUnpublished)`.
// Решение «видит ли черновики» принимает Policy модуля-владельца; Ar отвечает
// по готовому флагу. `create` (3) — authoring, не переносится.

const restore = (...args: Parameters<typeof stored>) =>
  LessonAr.restore(stored(...args));

describe('LessonAr.isPublished', () => {
  it('published — опубликован', () => {
    expect(restore('published').isPublished()).toBe(true);
  });

  it.each(['draft', 'archived'] as const)('%s — не опубликован', (status) => {
    expect(restore(status).isPublished()).toBe(false);
  });
});

describe('LessonAr.viewFor — без права на неопубликованное (гость, студент)', () => {
  it('draft — undefined (getVisibleFor: «DRAFT → null»)', () => {
    expect(restore('draft').viewFor(false)).toBeUndefined();
  });

  it('published — виден («PUBLISHED → урок»)', () => {
    expect(restore('published').viewFor(false)?.title).toBe('Урок 1');
  });
});

describe('LessonAr.viewFor — с правом на неопубликованное (автор, модератор)', () => {
  it('черновик виден', () => {
    expect(restore('draft').viewFor(true)?.status).toBe('draft');
  });
});

describe('LessonAr.stepIds — шаги урока для навигации', () => {
  it('наружу — копия: правка ответа не меняет урок', () => {
    const ar = restore('published');
    ar.stepIds().reverse();
    expect(ar.stepIds()).toEqual([STEP_1, STEP_2]);
  });
});

describe('LessonAr.outline — вклад в снимок', () => {
  it('lessonId, lessonTitle, stepIds — и только они', () => {
    const outline = restore('published').outline();
    expect(outline).toEqual({
      lessonId: LESSON,
      lessonTitle: 'Урок 1',
      stepIds: [STEP_1, STEP_2],
    });
  });
});
