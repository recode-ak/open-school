import { describe, expect, test } from 'bun:test';
import type { SchoolReviewsPolisScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { PlainText, TextBuilder } from 'dmg-ui/chat-ui';
import { SchoolReviewsPolisView } from './school-reviews-polis.view';

// Вид отзывов о школе: прочитаны не все потоки — экран говорит об этом, пустой он
// или нет. Карточку держит `review-answer-text.test.ts`.

type Data = DataOf<typeof SchoolReviewsPolisScreenDef>;

const REVIEW: NonNullable<Data['review']> = {
  occasion: { label: 'Учёба закончена', stream: 'JS Core' },
  writtenAt: Date.UTC(2026, 8, 20, 12),
  author: { name: 'Иван', role: 'student' },
  recipient: { name: 'Алексей', role: 'mentor' },
  ...{ text: 'Объясняет понятно.', asked: 1, answered: 1 },
};
const LATEST = 'ℹ️ Здесь отзывы последних потоков: 100.';

/** Первые строки текста вида: заголовок и то, что сразу под ним. */
const topOf = (data: Data): string[] => {
  const kit = {
    message: (text: string | ReturnType<TextBuilder['build']>) =>
      typeof text === 'string' ? TextBuilder.of(text) : text,
    options: [],
  };
  const text = SchoolReviewsPolisView.render(
    { data, actions: [], context: { timeZone: 'Asia/Oral' } } as never,
    kit as never,
  );
  return PlainText.of(text as never)
    .split('\n')
    .filter((line) => line !== '')
    .slice(0, 2);
};

describe('отзывы о школе — сто последних потоков', () => {
  test.each([
    [
      'отзывы есть',
      { review: REVIEW, index: 0, total: 240 },
      '💬 Отзывы о школе · 1/240',
    ],
    ['отзывов нет', { index: 0, total: 0 }, '💬 Пока нет отзывов о школе.'],
  ] as const)('%s — строка под заголовком', (_title, data, title) => {
    expect(topOf({ ...data, onlyLatest: 100 })).toEqual([title, LATEST]);
    expect(topOf(data)).not.toContain(LATEST);
  });
});
