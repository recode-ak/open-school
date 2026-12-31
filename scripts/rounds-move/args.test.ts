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

  it('возврат: потери, запись с числом ответов и без, снятие отметки', () => {
    const polisUrl = 'http://127.0.0.1:4530';
    const at = ['--polis', polisUrl];
    expect(parsed('plan', ...at)).toEqual({ mode: 'plan', polisUrl });
    expect(parsed('unmark', ...at)).toEqual({ mode: 'unmark', polisUrl });
    const back = { mode: 'back', polisUrl } as const;
    expect(parsed('back', ...at, '--write')).toEqual(back);
    expect(parsed('back', ...at, '--write', '--finished', '3')).toEqual({
      ...{ ...back, finished: 3 },
    });
  });

  it.each([
    [[]],
    [['plan']],
    [['plan', '--polis', 'http://127.0.0.1:4530', '--write']],
    [['back', '--polis', 'http://127.0.0.1:4530']],
    [['back', '--write', '--polis', 'http://127.0.0.1:4530']],
    [['back', '--polis', 'http://127.0.0.1:4530', '--write', '--finished']],
    [
      [
        ...['back', '--polis', 'http://127.0.0.1:4530'],
        ...['--write', '--finished', '-1'],
      ],
    ],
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
