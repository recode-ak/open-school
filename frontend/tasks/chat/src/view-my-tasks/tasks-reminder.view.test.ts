import { describe, expect, test } from 'bun:test';
import { TasksReminderView } from './tasks-reminder.view';

// Утренняя сводка: форма — по числу строк в данных (выпавшие дела код уже
// убрал). Полные тексты примеров — снимки (`open-school-bot.preview.test.ts`,
// `tasksReminder`; SC-1 с настоящими вкладами — `open-school-bot-task-cards`);
// здесь — склейка строк, хвост «ждёт N дн.», склонение и обрезка списка.

const rowOf = (line: string, waitDays?: number) => ({
  kind: 'test.case',
  key: line,
  line,
  ...(waitDays === undefined ? {} : { waitDays }),
});

const textOf = (rows: ReturnType<typeof rowOf>[], total: number) =>
  TasksReminderView.text({ rows, cases: [], total });

describe('tasksReminder — одно дело', () => {
  test('В-1. строка с днями → «Ждёт тебя: <строка> — ждёт N дн.»', () => {
    expect(textOf([rowOf('первое', 4)], 1)).toBe(
      '📋 Ждёт тебя: первое — ждёт 4 дн.',
    );
  });

  test('В-1. без дней строка получает точку, одну', () => {
    expect(textOf([rowOf('окно через 2 дн')], 3)).toBe(
      '📋 Ждёт тебя: окно через 2 дн.',
    );
    expect(textOf([rowOf('пауза по 23 дек.')], 3)).toBe(
      '📋 Ждёт тебя: пауза по 23 дек.',
    );
  });

  test('В-1. 0 дней — без хвоста', () => {
    expect(textOf([rowOf('первое', 0)], 1)).toBe('📋 Ждёт тебя: первое.');
  });
});

describe('tasksReminder — несколько дел', () => {
  test('В-2. шапка с числом строк, строки, «Всего» из total', () => {
    const rows = [rowOf('первое', 4), rowOf('второе'), rowOf('а'), rowOf('б')];
    expect(textOf(rows, 6)).toBe(
      [
        '📋 Ждут тебя — 4 дела:',
        '',
        '• первое — ждёт 4 дн.',
        '• второе',
        '• а',
        '• б',
        '',
        'Всего в «Моих задачах»: 6.',
      ].join('\n'),
    );
  });

  test.each([
    { n: 2, word: 'дела' },
    { n: 5, word: 'дел' },
    { n: 11, word: 'дел' },
    { n: 21, word: 'дело' },
    { n: 22, word: 'дела' },
    { n: 101, word: 'дело' },
    { n: 111, word: 'дел' },
  ])('В-3. $n → $word', ({ n, word }) => {
    const rows = Array.from({ length: n }, (_, i) => rowOf(`д${i}`));
    expect(textOf(rows, n).split('\n')[0]).toBe(`📋 Ждут тебя — ${n} ${word}:`);
  });

  test('В-4. больше 10 → первые 10 и «и ещё N — в «Моих задачах»»', () => {
    const rows = Array.from({ length: 13 }, (_, i) => rowOf(`д${i}`));
    const lines = textOf(rows, 15).split('\n');

    expect(lines.filter((l) => l.startsWith('• '))).toEqual(
      rows.slice(0, 10).map((r) => `• ${r.line}`),
    );
    expect(lines.slice(-3)).toEqual([
      'и ещё 3 — в «Моих задачах»',
      '',
      'Всего в «Моих задачах»: 15.',
    ]);
  });

  test('В-4. ровно 10 → без «и ещё»', () => {
    const rows = Array.from({ length: 10 }, (_, i) => rowOf(`д${i}`));
    expect(textOf(rows, 10)).not.toContain('и ещё');
  });
});
