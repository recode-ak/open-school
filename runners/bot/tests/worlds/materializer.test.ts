import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { StreamStatus } from '@o-scl/domain/stream/contract';
import {
  cleanupWorldFixtures,
  computeSourceHash,
  getWorldFixtures,
  materializeWorld,
} from './materializer';
import type { WorldDefinition } from './types';

const TEST_CACHE_DIR = path.join('/tmp', 'u7-test-worlds-cache');

const sampleWorldDef1: WorldDefinition = {
  name: 'test-sample',
  description: 'Пример тестового мира 1',
  persons: [
    {
      key: 'u1',
      name: 'Пользователь 1',
      telegramId: 1001,
      registeredAt: 'T-10d',
    },
  ],
  streams: [
    {
      key: 's1',
      title: 'Поток 1',
      description: 'Тестовый поток',
      courseKey: 'c1',
      mentorKey: 'u1',
      status: StreamStatus.ACTIVE,
      startedAt: 'T-5d',
    },
  ],
};

const sampleWorldDef2Modified: WorldDefinition = {
  ...sampleWorldDef1,
  description: 'Модифицированный тестовый мир',
};

describe('Материализатор и кеш миров (World Materializer)', () => {
  beforeEach(async () => {
    await rm(TEST_CACHE_DIR, { recursive: true, force: true });
  });

  afterEach(async () => {
    await rm(TEST_CACHE_DIR, { recursive: true, force: true });
  });

  it('вычисляет детерминированный sourceHash от определения мира', () => {
    const hash1 = computeSourceHash(sampleWorldDef1);
    const hash2 = computeSourceHash(sampleWorldDef1);
    const hash3 = computeSourceHash(sampleWorldDef2Modified);

    expect(hash1).toBeString();
    expect(hash1.length).toBe(16);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
  });

  it('sourceHash учитывает вложенные поля определения', () => {
    const changed: WorldDefinition = {
      ...sampleWorldDef1,
      persons: sampleWorldDef1.persons?.map((p) => ({
        ...p,
        telegramId: 2002,
      })),
    };

    expect(computeSourceHash(changed)).not.toBe(
      computeSourceHash(sampleWorldDef1),
    );
  });

  it('sourceHash учитывает исходники сборки: правка билдера сбрасывает кеш', () => {
    const before = computeSourceHash(sampleWorldDef1, '// builder v1');
    const after = computeSourceHash(sampleWorldDef1, '// builder v2');
    expect(after).not.toBe(before);
    expect(computeSourceHash(sampleWorldDef1, '// builder v1')).toBe(before);
  });

  it('sourceHash по умолчанию берёт все worlds/*.ts без тестов', async () => {
    const files = (await readdir(import.meta.dir))
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .sort();
    expect(files).toContain('builder.ts');
    expect(files).toContain('materializer.ts');
    const sources = (
      await Promise.all(
        files.map((f) => readFile(path.join(import.meta.dir, f), 'utf-8')),
      )
    ).join('\0');
    expect(computeSourceHash(sampleWorldDef1)).toBe(
      computeSourceHash(sampleWorldDef1, sources),
    );
    expect(computeSourceHash(sampleWorldDef1)).not.toBe(
      computeSourceHash(
        sampleWorldDef1,
        sources.replace('buildWorldState', 'buildWorldStat_'),
      ),
    );
  });

  it('sourceHash не зависит от порядка ключей во вложенных объектах', () => {
    const reordered: WorldDefinition = {
      ...sampleWorldDef1,
      streams: [
        {
          startedAt: 'T-5d',
          status: StreamStatus.ACTIVE,
          mentorKey: 'u1',
          courseKey: 'c1',
          description: 'Тестовый поток',
          title: 'Поток 1',
          key: 's1',
        },
      ],
    };

    expect(computeSourceHash(reordered)).toBe(
      computeSourceHash(sampleWorldDef1),
    );
  });

  it('первый вызов материализует мир в кеш (wasCached: false)', async () => {
    const res1 = await materializeWorld(sampleWorldDef1, {
      cacheDir: TEST_CACHE_DIR,
    });

    expect(res1.wasCached).toBe(false);
    expect(res1.manifest.name).toBe('test-sample');
    expect(res1.manifest.hash).toBe(computeSourceHash(sampleWorldDef1));

    // Проверяем наличие сгенерированных файлов
    const usersContent = await readFile(res1.paths.users, 'utf-8');
    const users = JSON.parse(usersContent);
    expect(users).toBeArray();
    expect(users.length).toBe(1);
    expect(users[0].name).toBe('Пользователь 1');
  });

  it('members.json пишется всегда: участник — каждый человек мира, людей нет — пустой список', async () => {
    const membersOf = async (world: WorldDefinition) => {
      const { dbDir } = await materializeWorld(world, {
        cacheDir: TEST_CACHE_DIR,
      });
      return JSON.parse(
        await readFile(path.join(dbDir, DATA_FILES.member), 'utf-8'),
      );
    };

    expect(await membersOf({ name: 'test-empty' })).toEqual([]);
    expect(
      await membersOf({
        name: 'test-author',
        persons: [
          { key: 'a1', name: 'Автор', telegramId: 1002, author: true },
          { key: 's1', name: 'Студент', telegramId: 1003 },
        ],
      }),
    ).toMatchObject([{ roles: ['AUTHOR'] }, { roles: [] }]);
  });

  it('повторный запрос без изменений мира не пересобирает (wasCached: true)', async () => {
    const res1 = await materializeWorld(sampleWorldDef1, {
      cacheDir: TEST_CACHE_DIR,
    });
    expect(res1.wasCached).toBe(false);

    const res2 = await materializeWorld(sampleWorldDef1, {
      cacheDir: TEST_CACHE_DIR,
    });
    expect(res2.wasCached).toBe(true);
    expect(res2.manifest.hash).toBe(res1.manifest.hash);
    expect(res2.dbDir).toBe(res1.dbDir);
  });

  it('правка исходников (изменение определения) приводит к пересборке с новым хешем', async () => {
    const res1 = await materializeWorld(sampleWorldDef1, {
      cacheDir: TEST_CACHE_DIR,
    });
    expect(res1.wasCached).toBe(false);

    const res2 = await materializeWorld(sampleWorldDef2Modified, {
      cacheDir: TEST_CACHE_DIR,
    });
    expect(res2.wasCached).toBe(false);
    expect(res2.manifest.hash).not.toBe(res1.manifest.hash);
  });

  it('мир появляется в кеше только целым: во время сборки каталога мира без world.json нет', async () => {
    const cachedDir = path.join(
      TEST_CACHE_DIR,
      `test-sample-${computeSourceHash(sampleWorldDef1)}`,
    );
    let done = false;
    let partialSeen = false;
    const build = materializeWorld(sampleWorldDef1, {
      cacheDir: TEST_CACHE_DIR,
    }).finally(() => {
      done = true;
    });
    while (!done) {
      if (
        existsSync(cachedDir) &&
        !existsSync(path.join(cachedDir, 'world.json'))
      ) {
        partialSeen = true;
      }
      await new Promise((r) => setImmediate(r));
    }
    const res = await build;

    expect(partialSeen).toBe(false);
    expect(res.dbDir).toBe(cachedDir);
    expect(await readdir(TEST_CACHE_DIR)).toEqual([path.basename(cachedDir)]);
  });

  it('пересборка заменяет каталог мира целиком: остатки прерванной сборки не остаются', async () => {
    const cachedDir = path.join(
      TEST_CACHE_DIR,
      `test-sample-${computeSourceHash(sampleWorldDef1)}`,
    );
    await mkdir(path.join(cachedDir, 'users'), { recursive: true });
    await writeFile(path.join(cachedDir, 'users', 'users.json'), '[{"обре');
    await writeFile(path.join(cachedDir, 'stale.json'), '{}');

    const res = await materializeWorld(sampleWorldDef1, {
      cacheDir: TEST_CACHE_DIR,
    });

    expect(res.wasCached).toBe(false);
    expect(existsSync(path.join(cachedDir, 'stale.json'))).toBe(false);
    expect(JSON.parse(await readFile(res.paths.users, 'utf-8'))).toHaveLength(
      1,
    );
    expect(await readdir(TEST_CACHE_DIR)).toEqual([path.basename(cachedDir)]);
  });

  it('copy-on-write раздача копий по тегу: копии изолированы друг от друга и от кеша', async () => {
    const copy1 = await getWorldFixtures(sampleWorldDef1, 'tag-a', {
      cacheDir: TEST_CACHE_DIR,
    });
    const copy2 = await getWorldFixtures(sampleWorldDef1, 'tag-b', {
      cacheDir: TEST_CACHE_DIR,
    });

    expect(copy1.dbDir).not.toBe(copy2.dbDir);

    // Модифицируем файл в copy1
    const modifiedUsers = [{ uuid: 'mod-1', name: 'Изолированный' }];
    await writeFile(copy1.users, JSON.stringify(modifiedUsers));

    // Проверяем, что в copy2 данные не изменились
    const copy2Users = JSON.parse(await readFile(copy2.users, 'utf-8'));
    expect(copy2Users[0].name).toBe('Пользователь 1');

    // Очищаем фикстуры
    await cleanupWorldFixtures(copy1);
    await cleanupWorldFixtures(copy2);
  });
});
