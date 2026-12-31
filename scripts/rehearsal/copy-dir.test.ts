import { describe, expect, it } from 'bun:test';
import { linkSync, mkdirSync, statSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';
import { CopyDir } from './copy-dir';

const dir = useTempDir('rehearsal-copy-');

const user = (uuid: string, telegramId?: number) => ({
  user: { uuid, name: 'Имя', telegramId },
  at: 1,
});

/** Живой каталог `live/data` и копия `copy` рядом. */
const lay = async () => {
  const live = dir().file('live');
  const copy = dir().file('copy');
  for (const at of [join(live, 'data'), copy]) {
    await Bun.write(join(at, 'members/members.json'), '[]');
  }
  const refusal = (path: string) => new CopyDir(path, [live]).refusal();
  return { live, copy, refusal };
};

describe('CopyDir', () => {
  it('отдельная копия годится', async () => {
    const { copy, refusal } = await lay();
    expect(refusal(copy)).toBeUndefined();
  });

  it('живой каталог, внутри него, вокруг него и ссылкой — отказ', async () => {
    const { live, refusal } = await lay();
    const link = dir().file('link');
    symlinkSync(join(live, 'data'), link);
    for (const path of [live, join(live, 'data'), dir().path, link]) {
      expect(refusal(path)).toContain('рабочий каталог');
    }
  });

  it('каталога нет или это не данные школы — отказ', async () => {
    const { refusal } = await lay();
    expect(refusal(dir().file('none'))).toContain('каталога нет');
    mkdirSync(dir().file('empty'));
    expect(refusal(dir().file('empty'))).toContain('members/members.json');
  });

  it('ссылка внутри копии увела бы запись в живой файл — отказ', async () => {
    const { live, copy, refusal } = await lay();
    const source = join(live, 'data/members/members.json');
    symlinkSync(source, join(copy, 'soft.json'));
    expect(refusal(copy)).toContain('ссылок — 1');
    linkSync(source, join(copy, 'hard.json'));
    expect(refusal(copy)).toContain('ссылок — 2');
  });

  it('кто проверит бота: известен, и личка открыта', async () => {
    const { copy } = await lay();
    const members = [
      { uuid: 'a', directChannel: 'blocked' },
      { uuid: 'b', directChannel: 'open' },
      { uuid: 'c', directChannel: 'open' },
    ];
    const people = [user('a', 1), user('b'), user('c', 3)];
    await Bun.write(
      join(copy, 'users/users-copy.json'),
      JSON.stringify(people),
    );
    const at = join(copy, 'members/members.json');
    await Bun.write(at, JSON.stringify(members));
    expect(await new CopyDir(copy, []).witness()).toBe(3);

    await Bun.write(at, JSON.stringify(members.slice(0, 2)));
    expect(await new CopyDir(copy, []).witness()).toBeUndefined();
  });

  it('итог прогона читает только хозяин', async () => {
    const { copy } = await lay();
    const run = new CopyDir(copy, []).run(Date.UTC(2026, 11, 31, 15, 4, 5));
    expect(run.path).toBe(join(copy, 'rehearsal/20261231-150405'));
    run.append('calls.jsonl', 'раз\n');
    run.append('calls.jsonl', 'два\n');
    expect(await Bun.file(join(run.path, 'calls.jsonl')).text()).toBe(
      'раз\nдва\n',
    );
    const mode = (path: string) => statSync(path).mode & 0o777;
    expect(mode(run.path)).toBe(0o700);
    expect(mode(join(run.path, 'calls.jsonl'))).toBe(0o600);
  });
});
