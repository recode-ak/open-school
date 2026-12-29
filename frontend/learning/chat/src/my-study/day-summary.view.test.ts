import { describe, expect, test } from 'bun:test';
import { DaySummaryView } from './day-summary.view';

// Ветки сводки студенту, которых нет в примерах: обычные сообщения держит
// снимок (`open-school-bot.preview.test.ts`, `daySummary`).

const HEAD = ['📊 Итог дня', '', 'Дата: 29 декабря', 'Поток: «Основы JS»'].join(
  '\n',
);
const text = (work: { steps: number; minutes: number; lesson?: string }) =>
  DaySummaryView.text({
    streamTitle: 'Основы JS',
    day: '2026-12-29',
    work: {
      lessons: { finished: [], started: [] },
      projects: { finished: [], started: [] },
      ...work,
    },
  });

describe('итог дня студента — разделов без данных нет', () => {
  test('вчера, среднего и времени нет — одно «сегодня»', () => {
    expect(text({ steps: 6, minutes: 0, lesson: 'Функции' })).toBe(
      `${HEAD}\n\nСегодня:\n- идёт урок «Функции»\n\nШагов:\n- сегодня: 6`,
    );
  });

  test('без шагов и открытого урока — только время', () => {
    expect(text({ steps: 0, minutes: 40 })).toBe(`${HEAD}\n\nВремя: 40 мин`);
  });
});
