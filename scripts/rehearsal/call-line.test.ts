import { describe, expect, it } from 'bun:test';
import { RehearsalCallLine } from './call-line';

const COPY = '/tmp/copy';
const POLIS = 'http://127.0.0.1:4630';
const parsed = (...args: string[]) => new RehearsalCallLine(args).parsed();

describe('RehearsalCallLine', () => {
  it('копия и polis; прочее — по умолчанию', () => {
    expect(parsed(COPY, '--polis', POLIS)).toEqual({
      ...{ copy: COPY, polisUrl: POLIS, minutes: 10 },
      ...{ shiftHours: 0, feedPort: 4631 },
    });
  });

  it('все ключи', () => {
    const rest = ['--minutes', '7', '--shift', '36', '--feed-port', '4700'];
    const args = [COPY, '--polis', POLIS, ...rest, '--bot', '/tmp/old'];
    expect(parsed(...args)).toEqual({
      ...{ copy: COPY, polisUrl: POLIS, minutes: 7 },
      ...{ shiftHours: 36, feedPort: 4700, bot: '/tmp/old' },
    });
  });

  it.each([
    [[]],
    [[COPY]],
    [['--polis', POLIS]],
    [[COPY, '--polis']],
    [[COPY, '--polis', POLIS, '--polis', POLIS]],
    [[COPY, '--polis', POLIS, '--minute', '6']],
    [[COPY, '--polis', POLIS, 'ещё']],
    // До ровного часа — 5 минут
    [[COPY, '--polis', POLIS, '--minutes', '6']],
    [[COPY, '--polis', POLIS, '--minutes', '1e1']],
    [[COPY, '--polis', POLIS, '--shift', '-1']],
  ])('непонятный вызов — отказ: %j', (args) => {
    expect(parsed(...args)).toBeUndefined();
  });

  it.each([
    'http://localhost:4630',
    'http://10.0.0.5:4630',
    'https://127.0.0.1:4630',
    'http://127.0.0.1:4630.example.com',
    'http://127.0.0.1',
    // Живой polis школы
    'http://127.0.0.1:4530',
  ])('polis не пробный — отказ: %s', (url) => {
    expect(parsed(COPY, '--polis', url)).toBeUndefined();
  });

  it.each([3101, 4173, 4517, 4520, 4530, 4531, 4630, 8443])(
    'порт сервера шине не достаётся: %d',
    (port) => {
      const args = [COPY, '--polis', POLIS, '--feed-port', String(port)];
      expect(parsed(...args)).toBeUndefined();
    },
  );
});
