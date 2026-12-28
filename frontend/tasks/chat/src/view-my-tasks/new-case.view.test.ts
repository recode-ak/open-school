import { describe, expect, test } from 'bun:test';
import { NewCaseNotificationDef } from '@o-scl/ui';
import { NewCaseView } from './new-case.view';

// «📋 Новая задача»: заголовок — подпись уведомления из Def, строка задачи — из
// данных (её выбирает код уведомления). Полные тексты примеров — снимки
// (`open-school-bot.preview.test.ts`, `newCase`); здесь — склейка строки.

const HEAD = NewCaseNotificationDef.label;

describe('«Новая задача» — сообщение', () => {
  test('В-1. строка задачи есть — «<подпись>: <строка>.»', () => {
    expect(NewCaseView.text({ line: 'строка задачи' })).toBe(
      `${HEAD}: строка задачи.`,
    );
  });

  test('В-1. строка кончается датой с точкой сокращения — точка одна', () => {
    expect(NewCaseView.text({ line: 'была пауза по 23 дек.' })).toBe(
      `${HEAD}: была пауза по 23 дек.`,
    );
  });

  test('В-1. строки нет — «<подпись>.»', () => {
    expect(NewCaseView.text({})).toBe(`${HEAD}.`);
  });

  test('В-1. сервис о задаче не ответил — слова на месте строки', () => {
    expect(NewCaseView.text({ silent: true })).toBe(
      `${HEAD}.\nЗадача: [данные не получены]`,
    );
  });
});
