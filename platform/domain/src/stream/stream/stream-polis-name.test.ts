import { describe, expect, it } from 'bun:test';
import { StreamPolisName } from './stream-polis-name';

const name = (moduleTitle: string, number = 7) =>
  new StreamPolisName('u7-school', moduleTitle, number).text();

describe('StreamPolisName', () => {
  it('школа, модуль и номер потока', () => {
    expect(name('Алгоритмика: ядро')).toBe('u7-school/Алгоритмика: ядро - 7');
  });

  it('лишние пробелы и переносы в названии модуля в имя не попадают', () => {
    expect(name('  Ввод/вывод \n\t в\u2028JS ', 12)).toBe(
      'u7-school/Ввод/вывод в JS - 12',
    );
  });

  it('длинное название модуля обрезается, номер остаётся', () => {
    const long = name('я'.repeat(600), 104);
    expect(long).toHaveLength(500);
    expect(long.endsWith('я… - 104')).toBe(true);
    expect(name(`${'я'.repeat(484)}😀${'я'.repeat(9)}`)).toBe(
      `u7-school/${'я'.repeat(484)}… - 7`,
    );
  });
});
