import { describe, expect, test } from 'bun:test';
import { PausesInStream } from './pauses-in-stream';

// Строка пауз в потоке — одна на дело ментора, сообщение ментору о паузе,
// карточку студента и «Мой прогресс»: сколько пауз, сколько дней взято
// (идущая — целиком) и сколько можно за поток.

describe('PausesInStream.line', () => {
  test('число пауз, взятые дни и срок потока — в одной строке', () => {
    expect(PausesInStream.line({ count: 3, days: 25, termDays: 40 })).toBe(
      '⏸ Паузы в потоке: 3, всего 25 дн. — можно до 40',
    );
  });
});
