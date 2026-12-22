import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { buildWorldState } from './builder';
import { getWorld } from './registry';
import type { WorldDefinition, WorldManifest, WorldState } from './types';

/** Интерфейс путей к фикстурам мира, совместимый с FixturePaths */
export interface WorldFixturePaths {
  /** Корень директории с фикстурами */
  dbDir: string;
  /** Путь к users.json */
  users: string;
  /** Путь к streams.json */
  streams: string;
  /** Путь к students.json */
  students: string;
  /** Пути к файлам курсов */
  courses: {
    modules: string;
    lessons: string;
    steps: string;
    courses: string;
  };
  /** Пути к файлам peer-review */
  peerReview: {
    campaigns: string;
    reviews: string;
  };
  /** Путь к манифесту world.json */
  manifest: string;
}

/** Результат материализации мира */
export interface WorldMaterializationResult {
  /** Корневая директория материализованного мира */
  dbDir: string;
  /** Манифест мира */
  manifest: WorldManifest;
  /** Пути к файлам данных */
  paths: WorldFixturePaths;
  /** Взят ли результат из кеша без повторной сборки */
  wasCached: boolean;
}

/** Опции материализации мира */
export interface MaterializeOptions {
  /** Базовая директория кеша миров (по умолчанию .cache/worlds) */
  cacheDir?: string;
  /** Принудительная пересборка с игнорированием существующего кеша */
  force?: boolean;
  /** Целевая директория для выгрузки (если указана, файлы копируются туда) */
  targetDir?: string;
  /** Метка (тег) теста для изолированной копии */
  tag?: string;
  /**
   * Опора T вместо опоры определения — для ручного мира, который живёт по
   * настоящим часам. С ней мир собирается мимо кеша: опора меняется каждый
   * запуск, кеш копил бы каталоги.
   */
  anchorDate?: Date;
}

const DEFAULT_CACHE_DIR = path.resolve(process.cwd(), '.cache/worlds');

/**
 * Исходники сборки миров (`worlds/*.ts` без тестов): билдер, его импорты и
 * запись файлов определяют результат, поэтому входят в ключ кеша.
 */
const WORLD_SOURCES = readdirSync(import.meta.dir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .sort()
  .map((f) => readFileSync(path.join(import.meta.dir, f), 'utf-8'))
  .join('\0');

/**
 * Вычисляет стабильный SHA-256 хеш от определения мира и исходников сборки
 * (первые 16 символов). `sources` — подмена исходников для тестов.
 */
export function computeSourceHash(
  def: WorldDefinition,
  sources: string = WORLD_SOURCES,
): string {
  // Каноническая сериализация: ключи сортируются на каждом уровне вложенности
  // (массив-реплэйсер оставил бы только ключи верхнего уровня)
  const canonicalString = JSON.stringify(def, (_key, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );
  return createHash('sha256')
    .update(canonicalString)
    .update('\0')
    .update(sources)
    .digest('hex')
    .slice(0, 16);
}

/**
 * Строит объект путей WorldFixturePaths для заданной директории базы данных.
 */
export function getPathsForDbDir(dbDir: string): WorldFixturePaths {
  return {
    dbDir,
    users: path.join(dbDir, 'users.json'),
    streams: path.join(dbDir, 'streams.json'),
    students: path.join(dbDir, 'students.json'),
    courses: {
      courses: path.join(dbDir, 'courses', 'courses.json'),
      modules: path.join(dbDir, 'courses', 'modules.json'),
      lessons: path.join(dbDir, 'courses', 'lessons.json'),
      steps: path.join(dbDir, 'courses', 'steps.json'),
    },
    peerReview: {
      campaigns: path.join(dbDir, 'peer-review', 'campaigns.json'),
      reviews: path.join(dbDir, 'peer-review', 'reviews.json'),
    },
    manifest: path.join(dbDir, 'world.json'),
  };
}

/**
 * Записывает WorldState на диск в виде JSON файлов.
 */
async function writeWorldFiles(
  targetDir: string,
  state: WorldState,
  manifest: WorldManifest,
): Promise<void> {
  await mkdir(path.join(targetDir, 'users'), { recursive: true });
  await mkdir(path.join(targetDir, 'members'), { recursive: true });
  await mkdir(path.join(targetDir, 'streams'), { recursive: true });
  await mkdir(path.join(targetDir, 'courses'), { recursive: true });
  await mkdir(path.join(targetDir, 'peer-review'), { recursive: true });
  await mkdir(path.join(targetDir, 'wish'), { recursive: true });
  await mkdir(path.join(targetDir, 'questionnaires'), { recursive: true });

  const paths = getPathsForDbDir(targetDir);

  const usersJson = JSON.stringify(state.users, null, 2);
  const streamsJson = JSON.stringify(state.streams, null, 2);
  const studentsJson = JSON.stringify(state.students, null, 2);

  await writeFile(paths.users, usersJson, 'utf-8');
  await writeFile(
    path.join(targetDir, 'users', 'users.json'),
    usersJson,
    'utf-8',
  );

  // Пишется всегда, и пустым: без файла участников каталог неполный
  await writeFile(
    path.join(targetDir, DATA_FILES.member),
    JSON.stringify(state.members, null, 2),
    'utf-8',
  );

  await writeFile(paths.streams, streamsJson, 'utf-8');
  await writeFile(
    path.join(targetDir, 'streams', 'streams.json'),
    streamsJson,
    'utf-8',
  );

  await writeFile(paths.students, studentsJson, 'utf-8');
  await writeFile(
    path.join(targetDir, 'streams', 'students.json'),
    studentsJson,
    'utf-8',
  );

  // Участников группы нет в большинстве миров — файл пишется, только если они есть
  if (state.groupParticipants.length > 0) {
    await writeFile(
      path.join(targetDir, DATA_FILES['group-participant']),
      JSON.stringify(state.groupParticipants, null, 2),
      'utf-8',
    );
  }

  await writeFile(
    paths.courses.courses,
    JSON.stringify(state.courses, null, 2),
    'utf-8',
  );
  await writeFile(
    paths.courses.modules,
    JSON.stringify(state.modules, null, 2),
    'utf-8',
  );
  await writeFile(
    paths.courses.lessons,
    JSON.stringify(state.lessons, null, 2),
    'utf-8',
  );
  await writeFile(
    paths.courses.steps,
    JSON.stringify(state.steps, null, 2),
    'utf-8',
  );

  await writeFile(
    paths.peerReview.campaigns,
    JSON.stringify(state.campaigns, null, 2),
    'utf-8',
  );
  await writeFile(
    paths.peerReview.reviews,
    JSON.stringify(state.reviews, null, 2),
    'utf-8',
  );

  await writeFile(
    path.join(targetDir, 'wish', 'wishes.json'),
    JSON.stringify(state.wishes ?? [], null, 2),
    'utf-8',
  );
  await writeFile(
    path.join(targetDir, 'questionnaires', 'questionnaires.json'),
    JSON.stringify(state.questionnaires ?? [], null, 2),
    'utf-8',
  );

  await writeFile(paths.manifest, JSON.stringify(manifest, null, 2), 'utf-8');
}

/**
 * Материализует мир с поддержкой кеширования по имени и хешу исходников.
 */
export async function materializeWorld(
  worldOrName: string | WorldDefinition,
  options?: MaterializeOptions,
): Promise<WorldMaterializationResult> {
  const found =
    typeof worldOrName === 'string' ? getWorld(worldOrName) : worldOrName;
  if (!found) {
    throw new Error(`Мир "${String(worldOrName)}" не найден в реестре`);
  }
  const def = options?.anchorDate
    ? { ...found, anchorDate: options.anchorDate }
    : found;
  const worldName = def.name ?? 'world';
  const sourceHash = computeSourceHash(def);
  const cacheBaseDir = options?.cacheDir ?? DEFAULT_CACHE_DIR;
  const cacheKey = `${worldName}-${sourceHash}`;
  const cachedDir = path.join(cacheBaseDir, cacheKey);
  const manifestPath = path.join(cachedDir, 'world.json');

  let wasCached = false;
  let manifest: WorldManifest | null = null;

  if (!options?.force && !options?.anchorDate) {
    manifest = await readCachedManifest(manifestPath, worldName, sourceHash);
    wasCached = manifest !== null;
  }

  if (!wasCached || !manifest) {
    const state = buildWorldState(def);
    manifest = {
      name: worldName,
      hash: sourceHash,
      generatedAt: new Date().toISOString(),
      sourceHash,
    };
    if (options?.anchorDate && options.targetDir) {
      await writeWorldFiles(options.targetDir, state, manifest);
      return {
        dbDir: options.targetDir,
        manifest,
        paths: getPathsForDbDir(options.targetDir),
        wasCached: false,
      };
    }
    manifest = await publishWorld(cachedDir, state, manifest, options?.force);
  }

  // Если запрошена выгрузка в целевую директорию targetDir
  if (options?.targetDir) {
    await mkdir(options.targetDir, { recursive: true });
    await cp(cachedDir, options.targetDir, { recursive: true });
    return {
      dbDir: options.targetDir,
      manifest,
      paths: getPathsForDbDir(options.targetDir),
      wasCached,
    };
  }

  return {
    dbDir: cachedDir,
    manifest,
    paths: getPathsForDbDir(cachedDir),
    wasCached,
  };
}

/** Манифест мира из кеша, если он того же мира и хеша; нет или битый — `null`. */
async function readCachedManifest(
  manifestPath: string,
  worldName: string,
  sourceHash: string,
): Promise<WorldManifest | null> {
  try {
    const existing = JSON.parse(
      await readFile(manifestPath, 'utf-8'),
    ) as WorldManifest;
    return existing.hash === sourceHash && existing.name === worldName
      ? existing
      : null;
  } catch {
    return null;
  }
}

/**
 * Кладёт мир в кеш целиком: собирает во временном каталоге рядом и переносит
 * `rename`, поэтому читатель кеша видит мир целым или не видит. Каталог занят
 * готовым миром того же хеша (собрал параллельный процесс) — берётся он;
 * занят остатками прерванной сборки или `force` — заменяется.
 */
async function publishWorld(
  cachedDir: string,
  state: WorldState,
  manifest: WorldManifest,
  force?: boolean,
): Promise<WorldManifest> {
  const building = `${cachedDir}.${process.pid}.${randomUUID()}.tmp`;
  const replaced = `${building}.old`;
  try {
    await writeWorldFiles(building, state, manifest);
    try {
      await rename(building, cachedDir);
      return manifest;
    } catch (error) {
      if (!isDirTaken(error)) throw error;
    }
    const ready = await readCachedManifest(
      path.join(cachedDir, 'world.json'),
      manifest.name,
      manifest.hash,
    );
    if (ready && !force) return ready;
    await rename(cachedDir, replaced);
    await rename(building, cachedDir);
    return manifest;
  } finally {
    await rm(building, { recursive: true, force: true });
    await rm(replaced, { recursive: true, force: true });
  }
}

/** `rename` каталога не удался, потому что на месте непустой каталог. */
function isDirTaken(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === 'ENOTEMPTY' || code === 'EEXIST';
}

/**
 * Создаёт изолированную временную копию фикстур мира (copy-on-write) для изолированного теста.
 * Наследует механизм fixture-loader.
 */
export async function getWorldFixtures(
  worldOrName: string | WorldDefinition = 'core-education',
  tag?: string,
  options?: MaterializeOptions,
): Promise<WorldFixturePaths> {
  const def =
    typeof worldOrName === 'string' ? getWorld(worldOrName) : worldOrName;
  if (!def) {
    throw new Error(`Мир "${String(worldOrName)}" не найден в реестре`);
  }
  const materialized = await materializeWorld(def, options);

  const worldName =
    typeof worldOrName === 'string'
      ? worldOrName
      : (worldOrName.name ?? 'world');
  const safeTag = tag ? `-${tag.replace(/[^a-z0-9]/gi, '-')}` : '';
  const tmpDir = path.join(
    '/tmp',
    `u7-world-${worldName}${safeTag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  );

  await mkdir(tmpDir, { recursive: true });
  await cp(materialized.dbDir, tmpDir, { recursive: true });

  return getPathsForDbDir(tmpDir);
}

/**
 * Удаляет временную директорию с фикстурами мира, если не выставлен KEEP_FIXTURES=1.
 */
export async function cleanupWorldFixtures(
  fixtures: WorldFixturePaths,
): Promise<void> {
  if (process.env.KEEP_FIXTURES === '1') {
    return;
  }
  try {
    await rm(fixtures.dbDir, { recursive: true, force: true });
  } catch {
    // Игнорируем ошибки удаления
  }
}
