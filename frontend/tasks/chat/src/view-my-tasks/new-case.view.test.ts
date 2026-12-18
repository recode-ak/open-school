import { describe, expect, test } from 'bun:test';
import { NewCaseNotificationDef } from '@o-scl/ui';
import { NewCaseView } from './new-case.view';

// «📋 Новое дело»: заголовок — подпись уведомления из Def, строка дела — из
// данных (её выбирает код уведомления). Полные тексты примеров — снимки
// (`open-school-bot.preview.test.ts`, `newCase`); здесь — склейка строки.

const HEAD = NewCaseNotificationDef.label;

describe('«Новое дело» — сообщение', () => {
  test('В-1. строка дела есть — «<подпись>: <строка>.»', () => {
    expect(NewCaseView.text({ line: 'строка дела' })).toBe(
      `${HEAD}: строка дела.`,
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
});
