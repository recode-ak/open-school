import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

describe('ServiceSource.dir', () => {
  const dir = mkdtempSync(join(tmpdir(), 'service-source-'));
  afterAll(() => rmSync(dir, { recursive: true }));

  test('версии нет — отказ одной строкой, в кеше ничего', async () => {
    const address = join(dir, 'repo.git');
    await Bun.spawn(['git', 'init', '--quiet', '--bare', address]).exited;
    const cache = join(dir, 'cache');
    const source = new ServiceSource(cache, () => {});
    const wanted = { name: 'open-polis', address, tag: 'v9.9.9' };
    await expect(source.dir(wanted)).rejects.toThrow(
      /^Мир: у open-polis нет версии 9\.9\.9$/,
    );
    expect(readdirSync(cache)).toEqual([]);
  });
});
