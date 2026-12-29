import { describe, expect, test } from 'bun:test';
import { ServiceSource } from './service-source';

const CATALOG = {
  'open-polis': 'git+ssh://git@github.com/recode-ak/polis.git#v0.21.0',
};

describe('ServiceSource.of', () => {
  test('адрес и тег — из каталога Bun', () => {
    expect(ServiceSource.of(CATALOG, 'open-polis')).toEqual({
      name: 'open-polis',
      address: 'ssh://git@github.com/recode-ak/polis.git',
      tag: 'v0.21.0',
    });
  });

  test.each(['0.22.0', 'v0.22.0'])('версия «%s» вместо каталожной', (it) => {
    expect(ServiceSource.of(CATALOG, 'open-polis', it).tag).toBe('v0.22.0');
  });

  test('пакета нет в каталоге или у него нет тега — отказ', () => {
    expect(() => ServiceSource.of(CATALOG, 'open-users')).toThrow('open-users');
    expect(() => ServiceSource.of({ a: '^1.0.0' }, 'a')).toThrow('тег');
  });

  test('версия — только версия: в команду git ничего лишнего', () => {
    expect(() => ServiceSource.of(CATALOG, 'open-polis', '--upload')).toThrow(
      'версия',
    );
  });
});
