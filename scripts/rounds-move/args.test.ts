import { describe, expect, it } from 'bun:test';
import { RoundsMoveCallLine } from './args';

const parsed = (...args: string[]) => new RoundsMoveCallLine(args).parsed();

describe('RoundsMoveCallLine', () => {
  it('выгрузка в названный файл', () => {
    expect(parsed('export', '/tmp/rounds.json')).toEqual({
      mode: 'export',
      file: '/tmp/rounds.json',
    });
  });

  it.each([
    [[]],
    [['export']],
    [['import', 'rounds.json']],
    [['export', '--write']],
    [['export', 'rounds.json', '--write']],
  ])('незнакомое и неполное — не вызов: %j', (args) => {
    expect(parsed(...args)).toBeUndefined();
  });
});
