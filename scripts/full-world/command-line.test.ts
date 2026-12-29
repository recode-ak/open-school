import { describe, expect, test } from 'bun:test';
import { CommandLine } from './command-line';

describe('CommandLine', () => {
  test('ключ — через пробел и через «=»', () => {
    const line = CommandLine.parse([
      ...['full', '--polis=0.23.0', '--break', 'bus'],
    ]);
    expect(line.name).toBe('full');
    expect(line.option('polis')).toBe('0.23.0');
    expect(line.option('break')).toBe('bus');
    expect(line.option('users')).toBeUndefined();
  });

  test('шаги и имя сервиса — слова после команды', () => {
    const line = CommandLine.parse(['walk', 'a.case.ts', '09:00']);
    expect(line.words).toEqual(['a.case.ts', '09:00']);
  });

  test.each([
    ['опечатка в имени', ['full', '--poils', '9.9.9']],
    ['ключ другой команды', ['walk', 'a.case.ts', '--break', 'bus']],
    ['ключ без значения', ['full', '--polis']],
    ['ключ с пустым значением', ['full', '--polis=']],
    ['ключ вместо значения', ['full', '--polis', '--break', 'bus']],
    ['лишнее слово', ['full', '9.9.9']],
    ['ломают не то', ['full', '--break=postgres']],
    ['шагов нет', ['walk']],
    ['чужая команда', ['fulll']],
    ['команды нет', []],
  ])('%s — отказ, а не прогон', (_, args) => {
    expect(() => CommandLine.parse(args)).toThrow(CommandLine.Refusal);
  });
});
