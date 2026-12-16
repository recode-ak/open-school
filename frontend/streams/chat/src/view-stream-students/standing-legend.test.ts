import { describe, expect, test } from 'bun:test';
import { StandingLegend } from './standing-legend';

type Legend = Parameters<typeof StandingLegend.text>[0];

describe('StandingLegend', () => {
  test('слова исхода по модулю — те же, что у хозяина слов', () => {
    const legend: Legend = [
      { mark: 'A', standing: 'passed' },
      { mark: 'B', standing: 'not_mastered' },
      { mark: 'C', standing: 'unfinished' },
    ];
    expect(StandingLegend.text(legend)).toBe(
      'A модуль пройден · B пройден, но не освоен · C модуль не пройден',
    );
  });

  test('ушедший — по инициатору, одним значком на оба исхода', () => {
    expect(StandingLegend.text([{ mark: 'A', standing: 'left' }])).toBe(
      'A покинул учёбу или перестал учиться',
    );
  });
});
