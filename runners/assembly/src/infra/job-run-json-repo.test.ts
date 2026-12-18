import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { TempDir } from 'dmg-core/testing';
import { type Logger, LogLevel } from '../logger';
import { JobRunJsonRepo } from './job-run-json-repo';

/** Логгер-заглушка: помнит предупреждения (`источник: сообщение`). */
function recordingLogger(): Logger & { readonly warnings: string[] } {
  const warnings: string[] = [];
  const noop = () => {};
  return {
    warnings,
    debug: noop,
    info: noop,
    warn: (source: string, message: string) => {
      warnings.push(`${source}: ${message}`);
    },
    error: noop,
    setLogLevel: noop,
    getLogLevel: () => LogLevel.INFO,
    setSourceLevel: noop,
  };
}

describe('JobRunJsonRepo', () => {
  // Каждый тест — свой файл в общем каталоге: порядок тестов не важен.
  let tmpDir: TempDir;

  beforeAll(() => {
    tmpDir = TempDir.create('job-run-store-');
  });

  afterAll(() => tmpDir.dispose());

  test('get без записи — undefined', async () => {
    const filePath = tmpDir.file('empty', 'last-runs.json');
    const logger = recordingLogger();
    const store = new JobRunJsonRepo(filePath, logger);
    expect(await store.getLastRunAt('job-a')).toBeUndefined();
    expect(logger.warnings).toEqual([]);
  });

  test('set → новый экземпляр читает записанное (переживание перезагрузки)', async () => {
    const filePath = tmpDir.file('reload', 'last-runs.json');
    const at = Date.UTC(2026, 0, 1, 12);
    const writer = new JobRunJsonRepo(filePath, recordingLogger());
    await writer.setLastRunAt('job-a', at);

    const reader = new JobRunJsonRepo(filePath, recordingLogger());
    expect(await reader.getLastRunAt('job-a')).toBe(at);
  });

  test('повреждённый файл — история начинается заново, без падения; предупреждение с путём', async () => {
    const filePath = tmpDir.file('corrupt', 'last-runs.json');
    mkdirSync(tmpDir.file('corrupt'), { recursive: true });
    writeFileSync(filePath, 'не-json{{{');

    const logger = recordingLogger();
    const store = new JobRunJsonRepo(filePath, logger);
    expect(await store.getLastRunAt('job-a')).toBeUndefined();
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]).toContain('job-run-repo:');
    expect(logger.warnings[0]).toContain(filePath);

    const at = Date.UTC(2026, 1, 1);
    await store.setLastRunAt('job-b', at);
    expect(
      await new JobRunJsonRepo(filePath, recordingLogger()).getLastRunAt(
        'job-b',
      ),
    ).toBe(at);
  });

  test('set по существующему файлу сохраняет ключи других заданий', async () => {
    const path = tmpDir.file('keep-keys', 'last-runs.json');
    mkdirSync(tmpDir.file('keep-keys'), { recursive: true });
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        lastRuns: {
          'job-a': Date.UTC(2026, 0, 1, 12),
          'job-b': Date.UTC(2026, 1, 1, 12),
        },
      }),
    );

    await new JobRunJsonRepo(path, recordingLogger()).setLastRunAt(
      'job-a',
      Date.UTC(2026, 2, 1),
    );

    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      version: 1,
      lastRuns: {
        'job-a': Date.UTC(2026, 2, 1),
        'job-b': Date.UTC(2026, 1, 1, 12),
      },
    });
  });

  test('записи подряд без ожидания — по очереди: в файле отметки всех заданий', async () => {
    const path = tmpDir.file('queued', 'last-runs.json');
    const repo = new JobRunJsonRepo(path, recordingLogger());

    await Promise.all([
      repo.setLastRunAt('job-a', Date.UTC(2026, 0, 1)),
      repo.setLastRunAt('job-b', Date.UTC(2026, 1, 1)),
      repo.setLastRunAt('job-c', Date.UTC(2026, 2, 1)),
    ]);

    expect(readdirSync(tmpDir.file('queued'))).toEqual(['last-runs.json']);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      version: 1,
      lastRuns: {
        'job-a': Date.UTC(2026, 0, 1),
        'job-b': Date.UTC(2026, 1, 1),
        'job-c': Date.UTC(2026, 2, 1),
      },
    });
  });

  test('сбой записи — отказ обещания; очередь не встаёт: следующая запись пишет и прежние отметки', async () => {
    const dir = tmpDir.file('write-fails');
    const path = tmpDir.file('write-fails', 'last-runs.json');
    // Каталог на месте файла: `rename` отказывает
    mkdirSync(path, { recursive: true });
    writeFileSync(tmpDir.file('write-fails', 'last-runs.json', 'x'), '');
    const repo = new JobRunJsonRepo(path, recordingLogger());

    await expect(repo.setLastRunAt('job-a', 1)).rejects.toThrow();
    rmSync(path, { recursive: true });
    await repo.setLastRunAt('job-b', 2);

    expect(readdirSync(dir)).toEqual(['last-runs.json']);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      version: 1,
      lastRuns: { 'job-a': 1, 'job-b': 2 },
    });
  });

  test('get: ISO-строка → undefined и предупреждение; соседние числовые ключи читаются', async () => {
    const path = tmpDir.file('legacy-file.json');
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        lastRuns: {
          'job-a': Date.UTC(2026, 0, 1, 12),
          'job-iso': '2026-01-01T12:00:00.000Z',
        },
      }),
    );

    const logger = recordingLogger();
    const store = new JobRunJsonRepo(path, logger);
    expect(await store.getLastRunAt('job-a')).toBe(Date.UTC(2026, 0, 1, 12));
    expect(logger.warnings).toEqual([]);

    expect(await store.getLastRunAt('job-iso')).toBeUndefined();
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]).toContain('job-run-repo:');
    expect(logger.warnings[0]).toContain('job-iso');
    expect(logger.warnings[0]).toContain(path);
  });

  test('get: отрицательное, дробное и не-число → undefined и предупреждение', async () => {
    const path = tmpDir.file('invalid-values.json');
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        lastRuns: { 'job-neg': -1, 'job-frac': 1.5, 'job-null': null },
      }),
    );

    const logger = recordingLogger();
    const store = new JobRunJsonRepo(path, logger);
    for (const name of ['job-neg', 'job-frac', 'job-null']) {
      expect(await store.getLastRunAt(name)).toBeUndefined();
    }
    expect(logger.warnings).toHaveLength(3);
    expect(logger.warnings[0]).toContain('job-neg');
    expect(logger.warnings[1]).toContain('job-frac');
    expect(logger.warnings[2]).toContain('job-null');
  });

  test('get: ноль — корректный Timestamp', async () => {
    const path = tmpDir.file('zero.json');
    writeFileSync(
      path,
      JSON.stringify({ version: 1, lastRuns: { 'job-z': 0 } }),
    );

    const logger = recordingLogger();
    expect(await new JobRunJsonRepo(path, logger).getLastRunAt('job-z')).toBe(
      0,
    );
    expect(logger.warnings).toEqual([]);
  });
});
