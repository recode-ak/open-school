import { describe, expect, test } from 'bun:test';
import { PauseExcept } from './pause-except';

// «Не считая паузы» в сообщениях цепочки: в конце фразы день несёт её точку
// («3 мая.»), внутри фразы — нет: после дня идёт «;» и продолжение.

describe('PauseExcept', () => {
  test('внутри фразы — день без точки конца фразы', () => {
    expect(PauseExcept.inner('2027-05-03')).toBe(', не считая паузы по 3 мая');
  });

  test('в конце фразы — точка своя', () => {
    expect(PauseExcept.suffix('2027-05-03')).toBe(
      ', не считая паузы по 3 мая.',
    );
  });

  test('паузы не было — пусто', () => {
    expect(PauseExcept.inner(undefined)).toBe('');
  });
});
