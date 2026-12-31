import { describe, expect, test } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard } from '@o-scl/ui';
import { PlainText, TextBuilder } from 'dmg-ui/chat-ui';
import { ReviewAnswerText } from './review-answer-text';

// Карточка отзыва из polis строками: чего polis не прислал, того в тексте нет.

const CARD: ReviewAnswerCard = {
  occasion: {
    ...{ label: 'Учёба закончена', stream: 'JS Core', mentor: 'Алексей' },
    studiedFrom: Date.UTC(2026, 8, 1, 4),
    // 18.09 в 21:00 UTC — в Уральске уже 19.09.
    settledAt: Date.UTC(2026, 8, 18, 21),
  },
  writtenAt: Date.UTC(2026, 8, 20, 12),
  author: { name: 'Иван', role: 'student', status: 'completed_passed' },
  recipient: { name: 'Алексей', role: 'mentor' },
  ...{ text: 'Объясняет понятно.', asked: 2, answered: 2 },
};

const linesOf = (card: ReviewAnswerCard) =>
  PlainText.of(
    new ReviewAnswerText(LocalZone.of('Asia/Oral'))
      .appendTo(new TextBuilder().text('Экран'), card)
      .build(),
  )
    .split('\n')
    .filter((line) => line !== '');

describe('карточка отзыва из polis — текст', () => {
  test('повод, поток, ментор, срок учёбы, дата, кто кому, сколько ответило, слова', () => {
    expect(linesOf(CARD)).toEqual([
      'Экран',
      '🎯 Повод: Учёба закончена',
      '📚 Поток: «JS Core»',
      '🧭 Ментор потока: Алексей',
      '🗓 Учёба: 01.09.2026 — 19.09.2026',
      '📅 Отзыв написан: 20.09.2026',
      '✍️ От: Иван (студент, модуль пройден)',
      '👤 Кому: Алексей (ментор)',
      '📊 Ответили: 2 из 2',
      '💬 «Объясняет понятно.»',
    ]);
  });

  test('спросили одного — строки «Ответили» нет', () => {
    const lines = linesOf({ ...CARD, asked: 1, answered: 1 });

    expect(lines.filter((line) => line.includes('Ответили'))).toEqual([]);
  });

  test('слов нет, их сняли, — так и сказано, а не пустая цитата', () => {
    expect(linesOf({ ...CARD, text: '' }).at(-1)).toBe('💬 Текста больше нет.');
  });

  test('начала учёбы нет — только её итог; нет и конца — строки нет', () => {
    const { studiedFrom: _, ...settled } = CARD.occasion;
    const { settledAt: __, ...unknown } = settled;

    expect(linesOf({ ...CARD, occasion: settled })).toContain(
      '🗓 Итог учёбы: 19.09.2026',
    );
    expect(
      linesOf({ ...CARD, occasion: unknown }).filter((l) => l.includes('🗓')),
    ).toEqual([]);
  });

  test('потока нет — строки нет; имён нет — «неизвестно»', () => {
    const lines = linesOf({
      ...CARD,
      occasion: { label: 'Уход из потока' },
      author: { role: 'student', status: 'studying' },
    });

    expect(lines).not.toContainEqual(expect.stringContaining('📚'));
    expect(lines).toContain('🧭 Ментор потока: неизвестно');
    expect(lines).toContain('✍️ От: неизвестно (студент, учится)');
  });
});
