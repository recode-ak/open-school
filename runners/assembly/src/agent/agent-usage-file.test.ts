import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { chmod, mkdir, readdir } from 'node:fs/promises';
import { TempDir } from 'dmg-core/testing';
import { SilentLogger } from '../testing/silent-logger';
import { AgentUsageFile } from './agent-usage-file';

describe('AgentUsageFile', () => {
  let tmp: TempDir;
  let path: string;
  let logger: SilentLogger;

  const open = () => new AgentUsageFile(path, logger);
  const mark = (file: AgentUsageFile, at: number) =>
    file.change((state) => {
      state.launchedAt = at;
    });
  const saved = () => Bun.file(path).json();
  const errors = () => logger.records.filter(({ level }) => level === 'error');

  beforeEach(() => {
    tmp = TempDir.create('agent-usage-');
    path = tmp.file('agent', 'usage.json');
    logger = new SilentLogger();
  });
  afterEach(async () => {
    await chmod(tmp.file('agent'), 0o700).catch(() => {});
    tmp.dispose();
  });

  test('нет файла — счёт с нуля; изменение на диске, как только вызов кончился', async () => {
    await mark(open(), 7);
    expect(await saved()).toEqual({
      version: 1,
      launchedAt: 7,
      days: {},
      lowBalance: false,
      reported: false,
    });
    expect(await open().read((state) => state.launchedAt)).toBe(7);
    expect(errors()).toEqual([]);
  });

  test('изменения разом: каждый шаг видит прежние, на диске — все', async () => {
    const file = open();
    const seen = await Promise.all(
      Array.from({ length: 5 }, () =>
        file.change((state) => {
          state.launchedAt = (state.launchedAt ?? 0) + 1;
          return state.launchedAt;
        }),
      ),
    );
    expect(seen).toEqual([1, 2, 3, 4, 5]);
    expect((await saved()).launchedAt).toBe(5);
  });

  test.each([
    ['битый JSON', '{"version":1,'],
    ['чужая версия', '{"version":2,"days":{}}'],
    [
      'чужая форма',
      '{"version":1,"days":{"2026-12-25":{"people":{}}},"lowBalance":false,"reported":false}',
    ],
  ])('%s — отложен рядом как был, error, счёт заново', async (_, text) => {
    await Bun.write(path, text);
    await mark(open(), 7);

    expect((await saved()).launchedAt).toBe(7);
    const aside = (await readdir(tmp.file('agent'))).filter((name) =>
      name.startsWith('usage.json.broken-'),
    );
    expect(aside).toHaveLength(1);
    expect(await Bun.file(tmp.file('agent', aside[0] ?? '')).text()).toBe(text);
    expect(errors()).toHaveLength(1);
  });

  test('файл не читается — не тронут, счёт в памяти, error один', async () => {
    // Каталог на месте файла: чтение отказывает не «нет файла».
    await mkdir(path, { recursive: true });
    const file = open();
    await mark(file, 7);
    await mark(file, 8);
    await file.settled();

    expect(await file.read((state) => state.launchedAt)).toBe(8);
    expect(await readdir(tmp.file('agent'))).toEqual(['usage.json']);
    expect(errors()).toHaveLength(1);
  });

  test('битый файл не отложить — он цел, счёт в памяти', async () => {
    await Bun.write(path, 'битый');
    await chmod(tmp.file('agent'), 0o500);
    const file = open();
    await mark(file, 7);
    await chmod(tmp.file('agent'), 0o700);
    await file.settled();

    expect(await file.read((state) => state.launchedAt)).toBe(7);
    expect(await Bun.file(path).text()).toBe('битый');
    expect(errors()).toHaveLength(1);
  });

  test('сбой записи — счёт в памяти, error один на полосу; settled дописывает', async () => {
    const file = open();
    await mark(file, 1);
    await chmod(tmp.file('agent'), 0o500);
    await mark(file, 2);
    await mark(file, 3);
    expect(errors()).toHaveLength(1);
    expect((await saved()).launchedAt).toBe(1);

    await chmod(tmp.file('agent'), 0o700);
    await file.settled();
    expect((await saved()).launchedAt).toBe(3);

    await chmod(tmp.file('agent'), 0o500);
    await mark(file, 4);
    expect(errors()).toHaveLength(2);
  });

  test('первая же запись сорвалась — error есть', async () => {
    await mkdir(tmp.file('agent'), { recursive: true });
    await chmod(tmp.file('agent'), 0o500);
    await mark(open(), 1);
    expect(errors()).toHaveLength(1);
    // По коду видно, место кончилось или права.
    expect(JSON.stringify(errors())).toContain('EACCES');
  });

  test('settled ждёт начатое изменение; счёт не трогали — файла нет', async () => {
    const idle = open();
    await idle.settled();
    expect(await Bun.file(path).exists()).toBe(false);

    const looked = open();
    await looked.read(() => undefined);
    await looked.settled();
    expect(await Bun.file(path).exists()).toBe(false);

    const file = open();
    void mark(file, 7);
    await file.settled();
    expect((await saved()).launchedAt).toBe(7);
  });
});
