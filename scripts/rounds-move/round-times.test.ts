import { describe, expect, it } from 'bun:test';
import { RoundTimes } from './round-times';
import { day } from './rounds-move.test-kit';
import type { MovedSaid } from './rounds-move.types';

const NOW = day(9);
const said = (at: number): MovedSaid => ({
  ...{ part: 'answers', question: 'goal', said: { words: 'Цель' }, at },
});
const problems = (
  over: Partial<ConstructorParameters<typeof RoundTimes>[0]>,
  finishedAt?: number,
  at = day(2),
) =>
  new RoundTimes(
    {
      openedAt: day(1),
      answers: [
        {
          ...{ askedId: 'строка', said: [said(at)] },
          ...(finishedAt !== undefined && { finishedAt }),
        },
      ],
      ...over,
    },
    NOW,
  ).problems;
const all = (at: number) => ({ closed: { by: 'all', at } as const });

describe('RoundTimes', () => {
  it('по порядку, хоть бы и в один миг, — годны', () => {
    expect(problems(all(day(4)), day(3))).toEqual([]);
    expect(problems({ openedAt: NOW, ...all(NOW) }, NOW, NOW)).toEqual([]);
    expect(problems({})).toEqual([]);
  });

  it.each<[string, readonly string[]]>([
    ['ответ на goal раньше, чем открытие', problems({ openedAt: day(3) })],
    ['«Готово» раньше, чем ответ на goal', problems(all(day(4)), day(1.5))],
    ['конец круга раньше, чем «Готово»', problems(all(day(3)), day(4))],
    ['выгрузка раньше, чем конец круга', problems(all(day(10)), day(3))],
    ['выгрузка раньше, чем ответ на goal', problems({}, undefined, day(10))],
    [
      'конец круга раньше, чем открытие',
      problems({ ...all(day(0)), answers: [] }),
    ],
  ])('%s', (why, found) => {
    expect(found).toEqual([why]);
  });
});
