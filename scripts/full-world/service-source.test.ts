import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ServiceSource } from './service-source';

// `git commit` пишет с `fsync`: занятый диск держит тест дольше общего срока
setDefaultTimeout(120_000);

const CATALOG = {
  'open-polis': 'git+ssh://git@github.com/recode-ak/polis.git#v0.21.0',
};

describe('ServiceSource.of', () => {
  test('адрес и тег — из каталога Bun', () => {
    expect(ServiceSource.of(CATALOG, 'open-polis')).toEqual({
      name: 'open-polis',
      address: 'ssh://git@github.com/recode-ak/polis.git',
      rev: 'v0.21.0',
      isTag: true,
    });
  });

  test.each(['0.22.0', 'v0.22.0'])('версия «%s» вместо каталожной', (it) => {
    expect(ServiceSource.of(CATALOG, 'open-polis', it).rev).toBe('v0.22.0');
  });

  test('коммит вместо тега — пока соседа не выпустили', () => {
    const catalog = { 'open-polis': 'git+file:///repo/polis#7fb1f89f' };
    expect(ServiceSource.of(catalog, 'open-polis')).toEqual({
      name: 'open-polis',
      address: 'file:///repo/polis',
      rev: '7fb1f89f',
      isTag: false,
    });
    expect(ServiceSource.of(catalog, 'open-polis', '0.25.1')).toEqual({
      name: 'open-polis',
      address: 'file:///repo/polis',
      rev: 'v0.25.1',
      isTag: true,
    });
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
    const wanted = { name: 'open-polis', address, rev: 'v9.9.9', isTag: true };
    await expect(source.dir(wanted)).rejects.toThrow(
      /^Мир: у open-polis нет версии 9\.9\.9$/,
    );
    expect(readdirSync(cache)).toEqual([]);
  });

  test('коммит — его собственный исходник, а не родитель; второй раз — из кеша', async () => {
    const repo = join(dir, 'neighbour');
    const git = async (...args: string[]) => {
      const who = ['-c', 'user.name=Тест', '-c', 'user.email=test@localhost'];
      const command = ['git', '-C', repo, ...who, ...args];
      const proc = Bun.spawn(command, { stdout: 'pipe', stderr: 'pipe' });
      expect(await proc.exited).toBe(0);
      return (await new Response(proc.stdout).text()).trim();
    };
    await Bun.write(join(repo, 'package.json'), '{"name":"neighbour"}');
    await git('init', '--quiet');
    await git('add', '.');
    await git('commit', '--quiet', '-m', 'первый');
    const rev = await git('rev-parse', '--short', 'HEAD');
    await Bun.write(join(repo, 'later.ts'), '');
    await git('add', '.');
    await git('commit', '--quiet', '-m', 'второй');

    const said: string[] = [];
    const source = new ServiceSource(join(dir, 'commits'), (it) =>
      said.push(it),
    );
    const wanted = {
      name: 'neighbour',
      address: `file://${repo}`,
      rev,
      isTag: false,
    };
    const got = await source.dir(wanted);
    expect(readdirSync(got)).toContain('package.json');
    expect(readdirSync(got)).not.toContain('later.ts');
    expect(await source.dir(wanted)).toBe(got);
    expect(said).toEqual([`neighbour ${rev}: беру исходник`]);
  });
});
