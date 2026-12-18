import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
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

  test('get без записи — undefined', () => {
    const filePath = tmpDir.file('empty', 'last-runs.json');
    const logger = recordingLogger();
    const store = new JobRunJsonRepo(filePath, logger);
    expect(store.getLastRunAt('job-a')).toBeUndefined();
    expect(logger.warnings).toEqual([]);
  });

  test('set → новый экземпляр читает записанное (переживание перезагрузки)', () => {
    const filePath = tmpDir.file('reload', 'last-runs.json');
    const at = Date.UTC(2026, 0, 1, 12);
    const writer = new JobRunJsonRepo(filePath, recordingLogger());
    writer.setLastRunAt('job-a', at);

    const reader = new JobRunJsonRepo(filePath, recordingLogger());
    expect(reader.getLastRunAt('job-a')).toBe(at);
  });

  test('повреждённый файл — история начинается заново, без падения; предупреждение с путём', () => {
    const filePath = tmpDir.file('corrupt', 'last-runs.json');
    mkdirSync(tmpDir.file('corrupt'), { recursive: true });
    writeFileSync(filePath, 'не-json{{{');

    const logger = recordingLogger();
    const store = new JobRunJsonRepo(filePath, logger);
    expect(store.getLastRunAt('job-a')).toBeUndefined();
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]).toContain('job-run-repo:');
    expect(logger.warnings[0]).toContain(filePath);

    const at = Date.UTC(2026, 1, 1);
    store.setLastRunAt('job-b', at);
    expect(
      new JobRunJsonRepo(filePath, recordingLogger()).getLastRunAt('job-b'),
    ).toBe(at);
  });

  test('set по существующему файлу сохраняет ключи других заданий', () => {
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

    new JobRunJsonRepo(path, recordingLogger()).setLastRunAt(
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

  test('set заменяет файл целиком (rename), а не переписывает на месте; временного файла не остаётся', () => {
    const path = tmpDir.file('atomic', 'last-runs.json');
    const repo = new JobRunJsonRepo(path, recordingLogger());
    repo.setLastRunAt('job-a', Date.UTC(2026, 0, 1));
    const before = statSync(path).ino;

    repo.setLastRunAt('job-b', Date.UTC(2026, 1, 1));

    expect(statSync(path).ino).not.toBe(before);
    expect(readdirSync(tmpDir.file('atomic'))).toEqual(['last-runs.json']);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      version: 1,
      lastRuns: {
        'job-a': Date.UTC(2026, 0, 1),
        'job-b': Date.UTC(2026, 1, 1),
      },
    });
  });

  test('сбой замены — исключение, временный файл удаляется', () => {
    const dir = tmpDir.file('rename-fails');
    const path = tmpDir.file('rename-fails', 'last-runs.json');
    mkdirSync(path, { recursive: true });
    writeFileSync(tmpDir.file('rename-fails', 'last-runs.json', 'x'), '');

    expect(() =>
      new JobRunJsonRepo(path, recordingLogger()).setLastRunAt('job-a', 1),
    ).toThrow();
    expect(readdirSync(dir)).toEqual(['last-runs.json']);
  });

  test('get: ISO-строка → undefined и предупреждение; соседние числовые ключи читаются', () => {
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
    expect(store.getLastRunAt('job-a')).toBe(Date.UTC(2026, 0, 1, 12));
    expect(logger.warnings).toEqual([]);

    expect(store.getLastRunAt('job-iso')).toBeUndefined();
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]).toContain('job-run-repo:');
    expect(logger.warnings[0]).toContain('job-iso');
    expect(logger.warnings[0]).toContain(path);
  });

  test('get: отрицательное, дробное и не-число → undefined и предупреждение', () => {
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
      expect(store.getLastRunAt(name)).toBeUndefined();
    }
    expect(logger.warnings).toHaveLength(3);
    expect(logger.warnings[0]).toContain('job-neg');
    expect(logger.warnings[1]).toContain('job-frac');
    expect(logger.warnings[2]).toContain('job-null');
  });

  test('get: ноль — корректный Timestamp', () => {
    const path = tmpDir.file('zero.json');
    writeFileSync(
      path,
      JSON.stringify({ version: 1, lastRuns: { 'job-z': 0 } }),
    );

    const logger = recordingLogger();
    expect(new JobRunJsonRepo(path, logger).getLastRunAt('job-z')).toBe(0);
    expect(logger.warnings).toEqual([]);
  });
});
