import { describe, expect, test } from 'bun:test';
import { StreamBreakdownLines } from './stream-breakdown-lines';

// Строки разбивки студентов потока: те же слова, что в шапке «Студентов»
// (итоги — `ModuleOutcomeWords`), порядок — учатся, итоги, выбыли; нулевые
// строки скрыты. «Студентов — N» и статус потока в блок не входят: это
// шапка экрана, а не разбивка. Слова — зона этого класса, поэтому литералы здесь.

const ZERO = {
  total: 0,
  studying: 0,
  left: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 0,
  paused: 0,
};

describe('строки разбивки потока', () => {
  test('все нули — строк нет, и total сам по себе строки не даёт', () => {
    expect(StreamBreakdownLines.of(ZERO)).toEqual([]);
    expect(StreamBreakdownLines.of({ ...ZERO, total: 5 })).toEqual([]);
  });

  test('все поля заполнены — порядок: учатся, пройден, не освоен, не пройден, выбыли', () => {
    const lines = StreamBreakdownLines.of({
      total: 20,
      studying: 6,
      passed: 5,
      notMastered: 4,
      unfinished: 3,
      left: 2,
      awaitingOutcome: 0,
      paused: 0,
    });
    expect(lines.map((line) => Array.from(line)[0])).toEqual([
      '📚',
      '✅',
      '🟡',
      '❌',
      '🚪',
    ]);
    expect(lines.map((line) => line.split(': ').at(-1))).toEqual([
      '6',
      '5',
      '4',
      '3',
      '2',
    ]);
  });

  test('нулевые строки скрыты, остальные сохраняют порядок', () => {
    const lines = StreamBreakdownLines.of({
      ...ZERO,
      total: 9,
      passed: 8,
      unfinished: 1,
    });
    expect(lines.map((line) => Array.from(line)[0])).toEqual(['✅', '❌']);
    expect(lines.map((line) => line.split(': ').at(-1))).toEqual(['8', '1']);
  });

  test('ждущие итога названы в строке «учатся», а не отдельной строкой', () => {
    const [plain] = StreamBreakdownLines.of({ ...ZERO, total: 3, studying: 3 });
    const lines = StreamBreakdownLines.of({
      ...ZERO,
      total: 3,
      studying: 3,
      awaitingOutcome: 2,
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith(plain as string)).toBe(true);
    expect(lines[0]).toContain('2');
    expect(lines[0]?.length).toBeGreaterThan((plain as string).length);
  });

  test('ждущих итога нет — скобок нет', () => {
    expect(StreamBreakdownLines.of({ ...ZERO, total: 1, studying: 1 })).toEqual(
      ['📚 учатся: 1'],
    );
  });

  // На паузе — тоже часть учащихся (SC-12, «ui»): обе части — одной скобкой,
  // нулевая не пишется.
  test.each([
    [
      { awaitingOutcome: 1, paused: 2 },
      '📚 учатся: 16 (из них ⏳ ждут итога: 1, ⏸ на паузе: 2)',
    ],
    [{ awaitingOutcome: 0, paused: 2 }, '📚 учатся: 16 (из них ⏸ на паузе: 2)'],
    [
      { awaitingOutcome: 1, paused: 0 },
      '📚 учатся: 16 (из них ⏳ ждут итога: 1)',
    ],
  ] as const)('%j — «%s»', (parts, line) => {
    expect(
      StreamBreakdownLines.of({ ...ZERO, total: 16, studying: 16, ...parts }),
    ).toEqual([line]);
  });
});
