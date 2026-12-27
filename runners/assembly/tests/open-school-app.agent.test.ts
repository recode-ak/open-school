import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { join } from 'node:path';
import { AgentModuleDef, AskUcDef, GetAnswerUcDef } from 'dmg-core/agent';
import type { AgentModel } from 'dmg-core/agent/app';
import {
  expectOk,
  ScriptedAgentModel,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { polisSource } from '../src/polis-source';
import { SilentLogger } from '../src/testing/silent-logger';
import { usersSource } from '../src/users-source';
import { SettlingApps } from './settling-apps';

// Агент в боевой сборке: настоящие операции и `DeepSeekModel`, сеть подменена.
// Поэтому «номер не уходит» проверяется по телу запроса, а не по данным внутри.

const KEY = 'sk-test-7Q';
const QUESTION = 'Кто такая Мария?';
const ANDREY = testUuid('person:andrey');
const MARIA = testUuid('person:maria');
const TELEGRAM = { andrey: 771_002_003, maria: 881_004_005 };

const apps = new SettlingApps();
let tmp: TempDir;
let logger: SilentLogger;

const env = (over: Partial<OpenSchoolAppEnv> = {}): OpenSchoolAppEnv => ({
  mode: 'test',
  dbDir: tmp.path,
  users: usersSource(tmp.path, undefined),
  openPolis: polisSource(undefined),
  communityGroup: { id: 1, url: 'https://t.me/test-comm' },
  studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
  ...over,
});
/** Окружение production: люди — сервис, до которого дело не доходит. */
const production = (agent?: { apiKey: string }) =>
  env({
    mode: 'production',
    users: usersSource(tmp.path, 'http://127.0.0.1:9'),
    openPolis: polisSource('http://127.0.0.1:9'),
    ...(agent === undefined ? {} : { agent }),
  });

const person = (uuid: string, name: string, telegramId: number) => ({
  uuid,
  name,
  telegramId,
  createdAt: 0,
  updatedAt: 0,
  version: 0,
});

beforeEach(() => {
  tmp = TempDir.create('open-school-app-agent-');
  logger = new SilentLogger();
});

afterEach(async () => {
  await apps.delivered();
  tmp.dispose();
});

describe('OpenSchoolApp: что уходит модели', () => {
  /** Тела запросов к DeepSeek. */
  let bodies: string[];
  let fetched: { mockRestore(): void };

  beforeEach(async () => {
    bodies = [];
    await Bun.write(
      join(tmp.path, 'users/users.json'),
      JSON.stringify([
        person(ANDREY, 'Андрей', TELEGRAM.andrey),
        person(MARIA, 'Мария', TELEGRAM.maria),
      ]),
    );
    await Bun.write(join(tmp.path, 'members/members.json'), '[]');
    const message = {
      content: '',
      reasoning_content: 'Кто это?',
      tool_calls: [
        {
          id: 'c1',
          type: 'function',
          function: {
            name: 'user__getUsersByIds',
            arguments: JSON.stringify({ userIds: [ANDREY, MARIA] }),
          },
        },
      ],
    };
    fetched = spyOn(globalThis, 'fetch').mockImplementation((async (
      _url: string,
      init: RequestInit,
    ) => {
      bodies.push(String(init.body));
      const choice =
        bodies.length === 1
          ? { finish_reason: 'tool_calls', message }
          : {
              finish_reason: 'stop',
              message: { content: 'Мария учится в потоке 9.' },
            };
      return Response.json({ choices: [choice] });
    }) as unknown as typeof fetch);
  });

  afterEach(() => fetched.mockRestore());

  test('номеров Telegram и ключа нет ни в телах, ни в логе', async () => {
    const app = apps.build(env({ agent: { apiKey: KEY } }), { logger });
    const caller = expectOk(await app.callers.resolve(ANDREY, testTrace()));

    expectOk(
      await app.apiApp.dispatch(
        AgentModuleDef,
        AskUcDef.command({ text: QUESTION, fresh: false }),
        caller,
        testTrace(),
      ),
    );

    expect(bodies).toHaveLength(2);
    const answered = JSON.parse(bodies[1] ?? '').messages.at(-1);
    expect(answered.role).toBe('tool');
    const { users } = JSON.parse(answered.content);
    expect(
      users.map((user: { name: string; telegramId: unknown }) => [
        user.name,
        user.telegramId,
      ]),
    ).toEqual([
      ['Андрей', '[redacted]'],
      ['Мария', '[redacted]'],
    ]);
    const outside = bodies.join('\n') + JSON.stringify(logger.records);
    for (const hidden of [TELEGRAM.andrey, TELEGRAM.maria, KEY]) {
      expect(outside).not.toContain(String(hidden));
    }

    const { answer } = expectOk(
      await app.apiApp.dispatch(
        AgentModuleDef,
        GetAnswerUcDef.command({}),
        caller,
        testTrace(),
      ),
    );
    expect(answer?.text).toBe('Мария учится в потоке 9.');
  });
});

describe('OpenSchoolApp: модель агента', () => {
  /** Записи `error` после старта сборки. */
  const startErrors = async (one: OpenSchoolAppEnv, model?: AgentModel) => {
    const app = new OpenSchoolApp(one, {
      logger,
      jobStartDelayMs: 60_000,
      ...(model ? { model } : {}),
    });
    app.start();
    await app.stop();
    await app.settled();
    return logger.records.filter(({ level }) => level === 'error');
  };

  test('production без ключа — приложение стартует, в логе error с причиной', async () => {
    const [record, ...rest] = await startErrors(production());
    expect(rest).toEqual([]);
    expect(record?.message).toContain('DEEPSEEK_API_KEY');
    expect(JSON.stringify(record)).toContain('no_key');
  });

  test('ключ не встанет в заголовок — bad_key, самого ключа в логе нет', async () => {
    const records = await startErrors(production({ apiKey: 'sk секрет' }));
    expect(JSON.stringify(records)).toContain('bad_key');
    // Баланс с таким ключом не спрашивают: проверка о себе не заявила.
    expect(JSON.stringify(logger.records)).not.toContain('agent-usage');
    expect(JSON.stringify(logger.records)).not.toContain('секрет');
  });

  test('годный ключ в production и отсутствие ключа вне его — тихо', async () => {
    expect(await startErrors(production({ apiKey: KEY }))).toEqual([]);
    expect(await startErrors(env())).toEqual([]);
  });

  test('порт модели в production — отказ', () => {
    expect(
      () =>
        new OpenSchoolApp(production(), {
          logger,
          model: new ScriptedAgentModel(),
        }),
    ).toThrow('Порт model в production');
  });
});
