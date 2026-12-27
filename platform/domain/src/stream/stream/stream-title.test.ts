import { describe, expect, it } from 'bun:test';
import { StreamTitle } from './stream-title';

describe('StreamTitle.isSame', () => {
  it.each([
    ['другой регистр', 'ПОТОК js-1', true],
    ['лишние пробелы по краям и внутри', '  Поток   JS-1 ', true],
    ['широкие буквы', 'Поток ＪＳ-1', true],
    ['невидимый знак внутри', 'По\u200Bток JS-1', true],
    ['другое название', 'Поток JS-10', false],
    ['слово без пробела', 'ПотокJS-1', false],
  ])('%s: «%s» — %p', (_, title, expected) => {
    expect(new StreamTitle('Поток JS-1').isSame(title)).toBe(expected);
  });

  it('эмодзи со знаком начертания и без него — одно название', () => {
    expect(new StreamTitle('Поток \u2764').isSame('Поток \u2764\uFE0F')).toBe(
      true,
    );
  });
});
