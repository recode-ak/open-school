import { describe, expect, test } from 'bun:test';
import { TasksAwaitedText } from './tasks-awaited-text';

// Причина у отключённой «✅ Завершить», когда поток держат задачи его полиса.
// Ответ на нажатие — до 200 знаков: длинное название сокращается.

describe('TasksAwaitedText', () => {
  test('одна — названа', () => {
    expect(TasksAwaitedText.of(['Сдать отчёт'])).toBe(
      'Поток пока не завершить: в его полисе открыта задача «Сдать отчёт».',
    );
  });

  test('несколько — первая и сколько ещё', () => {
    expect(TasksAwaitedText.of(['Сдать отчёт', 'Б', 'В'])).toBe(
      'Поток пока не завершить: в его полисе открыта задача «Сдать отчёт» и ещё 2.',
    );
  });

  test('длинное название — сокращено до предела', () => {
    const text = TasksAwaitedText.of(['Отчёт '.repeat(60), 'Б']);

    expect(text.length).toBeLessThanOrEqual(200);
    expect(text).toEndWith('…» и ещё 1.');
  });

  test('ни одной не названо — общими словами', () => {
    expect(TasksAwaitedText.of([])).toBe(
      'Поток пока не завершить: внутри ещё есть открытые цели или задачи.',
    );
  });
});
