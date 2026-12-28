import { describe, expect, test } from 'bun:test';
import { DaySummaryView } from './day-summary.view';

// Ветки сводки студенту, которых нет в примерах: обычные сообщения держит
// снимок (`open-school-bot.preview.test.ts`, `daySummary`).

const NO_TITLES = { finished: [], started: [] };
const text = (work: { steps: number; minutes: number; lesson?: string }) =>
  DaySummaryView.text({
    streamTitle: 'Основы JS',
    day: '2026-12-29',
    work: { lessons: NO_TITLES, projects: NO_TITLES, ...work },
  });

describe('итог дня студента — сообщение', () => {
  test('шаги есть, но урок ни закончен, ни начат — на чём остановились', () => {
    expect(text({ steps: 6, minutes: 45, lesson: 'Функции' })).toBe(
      [
        '📊 Поток «Основы JS» — твой итог дня, 29 декабря',
        '6 шагов, 45 мин.',
        'Урок «Функции» ещё не закончен.',
      ].join('\n'),
    );
  });

  test('занятие без открытого урока — только время', () => {
    expect(text({ steps: 0, minutes: 40 })).toBe(
      '📊 Поток «Основы JS» — твой итог дня, 29 декабря\nЗанятие 40 мин.',
    );
  });
});
