import { describe, expect, it } from 'bun:test';
import { StepAr } from './step.ar';
import { STEP, storedCode, storedText } from './step.fixture';

// Перенос `a-root.test.ts`: `getVisibleFor` (6) на `viewFor(canSeeUnpublished)`.
// Решение «видит ли черновики» принимает Policy модуля-владельца; Ar отвечает
// по готовому флагу. `create` text/code/file (5) — authoring, не переносится;
// виды шага покрывает `step.state.test.ts`.

describe('StepAr.isPublished', () => {
  it('published — опубликован', () => {
    expect(StepAr.restore(storedText('published')).isPublished()).toBe(true);
  });

  it.each(['draft', 'archived'] as const)('%s — не опубликован', (status) => {
    expect(StepAr.restore(storedText(status)).isPublished()).toBe(false);
  });
});

describe('StepAr.viewFor — без права на неопубликованное (гость, студент)', () => {
  it('draft — undefined (getVisibleFor: «DRAFT → null»)', () => {
    expect(StepAr.restore(storedText('draft')).viewFor(false)).toBeUndefined();
  });

  it('published — виден («PUBLISHED → шаг»)', () => {
    expect(
      StepAr.restore(storedText('published')).viewFor(false)?.description,
    ).toBe('Шаг 1');
  });
});

describe('StepAr.viewFor — с правом на неопубликованное (автор, модератор)', () => {
  it('черновик виден', () => {
    expect(StepAr.restore(storedText('draft')).viewFor(true)?.status).toBe(
      'draft',
    );
  });
});

describe('StepAr.summaryFor — для getStepsByLessons', () => {
  it('published: uuid, description и status — и только они', () => {
    const summary = StepAr.restore(storedCode('published')).summaryFor(false);
    expect(summary).toEqual({
      uuid: STEP,
      description: 'Шаг 1',
      status: 'published',
    });
  });

  it('архивный шаг с правом — summary со статусом', () => {
    expect(
      StepAr.restore(storedText('archived')).summaryFor(true)?.status,
    ).toBe('archived');
  });
});
