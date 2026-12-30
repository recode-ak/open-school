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

  it.each(['check', 'mark'] as const)('%s: файл и адрес polis', (mode) => {
    const polisUrl = 'http://127.0.0.1:4530';
    expect(parsed(mode, 'rounds.json', '--polis', polisUrl)).toEqual({
      ...{ mode, polisUrl, file: 'rounds.json' },
    });
  });

  it.each([
    [[]],
    [['check', 'rounds.json']],
    [['check', '--polis', 'http://127.0.0.1:4530']],
    [['mark', 'rounds.json', '--polis', '127.0.0.1:4530']],
    [['mark', 'rounds.json', '--polis', 'http://127.0.0.1:4530', '--write']],
    [['export', 'rounds.json', '--polis', 'http://127.0.0.1:4530']],
    [['export']],
    [['import', 'rounds.json']],
    [['export', '--write']],
    [['export', 'rounds.json', '--write']],
  ])('незнакомое и неполное — не вызов: %j', (args) => {
    expect(parsed(...args)).toBeUndefined();
  });
});
