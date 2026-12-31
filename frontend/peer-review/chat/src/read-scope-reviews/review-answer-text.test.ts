import { describe, expect, test } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard } from '@o-scl/ui';
import { PlainText, TextBuilder, type TextLimit } from 'dmg-ui/chat-ui';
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
  ...{ hasPast: false, isAboutMe: false, isMine: false },
  address: { roundId: 'r', askedId: 'a', personId: 'p' },
};

const LIMIT = { max: 4096, unit: 'utf16' } as const;
const textOf = (card: ReviewAnswerCard, limit: TextLimit = LIMIT) => {
  const text = new TextBuilder().text('Экран');
  const isCut = new ReviewAnswerText(LocalZone.of('Asia/Oral'), limit).appendTo(
    text,
    card,
  );
  return { isCut, plain: PlainText.of(text.build()) };
};
/** Полдень 5 января в Уральске. */
const JAN_5 = Date.UTC(2027, 0, 5, 7);
const linesOf = (card: ReviewAnswerCard) =>
  textOf(card)
    .plain.split('\n')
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

  test('исправлен — день правки рядом с днём отзыва', () => {
    expect(linesOf({ ...CARD, revisedAt: JAN_5 })).toContain(
      '📅 Отзыв написан: 20.09.2026, изменён 05.01.2027',
    );
  });

  test('снят — отметка и день вместо текста', () => {
    const { text: _, ...rest } = CARD;

    expect(linesOf({ ...rest, takenBackAt: JAN_5 }).at(-1)).toBe(
      '🚫 Отзыв снят 05.01.2027.',
    );
  });

  test.each([
    [
      { text: 'Спасибо!', at: JAN_5, isRevised: false },
      '✍️ Алексей, 05.01.2027: «Спасибо!»',
    ],
    [
      { text: 'Спасибо!', at: JAN_5, isRevised: true },
      '✍️ Алексей, изменено 05.01.2027: «Спасибо!»',
    ],
    [{ at: JAN_5, isRevised: true }, '✍️ Алексей: своё слово снято 05.01.2027.'],
  ])('своё слово адресата — под отзывом: %j', (ownWord, line) => {
    expect(linesOf({ ...CARD, ownWord }).at(-1)).toBe(line);
  });

  test('не влезает — режется своё слово, отзыв целиком; обрезанное видно', () => {
    const ownWord = { text: 'слово '.repeat(200), at: JAN_5, isRevised: false };
    const limit = { max: 400, unit: 'utf16' } as const;

    const { isCut, plain } = textOf({ ...CARD, ownWord }, limit);

    expect(isCut).toBe(true);
    expect(plain.length).toBeLessThanOrEqual(400);
    expect(plain).toContain('💬 «Объясняет понятно.»');
    expect(plain).toEndWith('…»');
    expect(textOf({ ...CARD, ownWord }).isCut).toBe(false);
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
