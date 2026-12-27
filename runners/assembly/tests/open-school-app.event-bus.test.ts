import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { InProcEventBus } from 'dmg-core/app';
import { TempDir } from 'dmg-core/testing';
import { ConsoleLogger } from '../src/console-logger';
import { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { polisSource } from '../src/polis-source';
import { usersSource } from '../src/users-source';

// Порт шины — для тестов: мир ждёт доставку реакций без пауз. Без порта
// сборка создаёт свою `InProcEventBus`; в production порт — исключение.

const env = (dbDir: string): OpenSchoolAppEnv => ({
  mode: 'test',
  dbDir,
  users: usersSource(dbDir, undefined),
  openPolis: polisSource(undefined),
  communityGroup: { id: 1, url: 'https://t.me/test-comm' },
  studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
});

let tmp: TempDir;

beforeEach(() => {
  tmp = TempDir.create('open-school-app-bus-');
});

afterEach(() => {
  tmp.dispose();
});

describe('OpenSchoolApp: порт шины событий', () => {
  test('порт eventBus — шина приложения', () => {
    const logger = new ConsoleLogger();
    const bus = new InProcEventBus(logger);

    const app = new OpenSchoolApp(env(tmp.path), { logger, eventBus: bus });

    expect(app.eventBus).toBe(bus);
  });

  test('без порта — своя шина сборки', () => {
    const app = new OpenSchoolApp(env(tmp.path), {
      logger: new ConsoleLogger(),
    });

    expect(app.eventBus).toBeInstanceOf(InProcEventBus);
  });

  test('production с портом eventBus — исключение сборки', () => {
    const logger = new ConsoleLogger();
    expect(
      () =>
        new OpenSchoolApp(
          { ...env(tmp.path), mode: 'production' },
          { logger, eventBus: new InProcEventBus(logger) },
        ),
    ).toThrow('Порт eventBus в production');
  });
});
