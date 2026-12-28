import { describe, expect, test } from 'bun:test';
import { TasksReminderView } from './tasks-reminder.view';

// Утренняя сводка: форма — по числу строк в данных (выпавшие задачи код уже
// убрал). Полные тексты примеров — снимки (`open-school-bot.preview.test.ts`,
// `tasksReminder`; SC-1 с настоящими вкладами — `open-school-bot-task-cards`);
// здесь — склейка строк, хвост «ждёт N дн.», склонение и обрезка списка.

const rowOf = (line?: string, waitDays?: number) => ({
  kind: 'test.case',
  key: line ?? 'молчит',
  ...(line === undefined ? {} : { line }),
  ...(waitDays === undefined ? {} : { waitDays }),
});

const textOf = (rows: ReturnType<typeof rowOf>[], total: number) =>
  TasksReminderView.text({ rows, cases: [], total });

describe('tasksReminder — одна задача', () => {
  test('В-1. строка с днями → «Ждёт тебя: <строка> — ждёт N дн.»', () => {
    expect(textOf([rowOf('первое', 4)], 1)).toBe(
      '📋 Ждёт тебя: первое — ждёт 4 дн.',
    );
  });

  test('В-1. без дней строка получает точку, одну', () => {
    expect(textOf([rowOf('окно через 2 дн')], 1)).toBe(
      '📋 Ждёт тебя: окно через 2 дн.',
    );
    expect(textOf([rowOf('пауза по 23 дек.')], 1)).toBe(
      '📋 Ждёт тебя: пауза по 23 дек.',
    );
  });

  test('В-5. других открытых задач больше — «Ещё N — в «Моих задачах».», N — total без строки', () => {
    expect(textOf([rowOf('первое', 4)], 4)).toBe(
      [
        '📋 Ждёт тебя: первое — ждёт 4 дн.',
        '',
        'Ещё 3 — в «Моих задачах».',
      ].join('\n'),
    );
  });

  test('В-1. 0 дней — без хвоста', () => {
    expect(textOf([rowOf('первое', 0)], 1)).toBe('📋 Ждёт тебя: первое.');
  });
});

describe('tasksReminder — сервис о задаче не ответил', () => {
  test('В-6. одна задача — слова своей строкой, без точки', () => {
    expect(textOf([rowOf()], 1)).toBe(
      '📋 Ждёт тебя:\nЗадача: [данные не получены]',
    );
  });

  test('В-6. среди других — строкой списка на своём месте', () => {
    expect(textOf([rowOf(), rowOf('второе', 3)], 2)).toBe(
      [
        '📋 Ждут тебя — 2 задачи:',
        '',
        '• Задача: [данные не получены]',
        '• второе — ждёт 3 дн.',
      ].join('\n'),
    );
  });
});

describe('tasksReminder — несколько задач', () => {
  test('В-2. шапка с числом строк, строки, «Ещё N» — total без показанных', () => {
    const rows = [rowOf('первое', 4), rowOf('второе'), rowOf('а'), rowOf('б')];
    expect(textOf(rows, 10)).toBe(
      [
        '📋 Ждут тебя — 4 задачи:',
        '',
        '• первое — ждёт 4 дн.',
        '• второе',
        '• а',
        '• б',
        '',
        'Ещё 6 — в «Моих задачах».',
      ].join('\n'),
    );
  });

  test('В-5. показаны все открытые задачи — строки «Ещё» нет', () => {
    const rows = [rowOf('первое'), rowOf('второе'), rowOf('а')];
    expect(textOf(rows, 3).split('\n').at(-1)).toBe('• а');
  });

  test.each([
    { n: 2, word: 'задачи' },
    { n: 4, word: 'задачи' },
    { n: 5, word: 'задач' },
    { n: 10, word: 'задач' },
  ])('В-3. $n → $word', ({ n, word }) => {
    const rows = Array.from({ length: n }, (_, i) => rowOf(`д${i}`));
    expect(textOf(rows, n).split('\n')[0]).toBe(`📋 Ждут тебя — ${n} ${word}:`);
  });

  test('В-4. больше 10 → первые 10, шапка по показанным, «Ещё N» — total без показанных', () => {
    const rows = Array.from({ length: 13 }, (_, i) => rowOf(`д${i}`));
    const lines = textOf(rows, 17).split('\n');

    // Шапка считает показанные строки, а не все 13.
    expect(lines[0]).toMatch(/ 10 задач:$/);
    expect(lines.filter((l) => l.startsWith('• '))).toEqual(
      rows.slice(0, 10).map((r) => `• ${r.line}`),
    );
    expect(lines.slice(-2)).toEqual(['', 'Ещё 7 — в «Моих задачах».']);
  });
});
