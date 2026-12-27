import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { AgentModuleDef, AskUcDef, GetAnswerUcDef } from 'dmg-core/agent';
import {
  expectOk,
  ScriptedAgentModel,
  type ScriptedReply,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { REQUESTS_PER_QUESTION } from '../src/agent/school-agent-model';
import { AGENT_USAGE_FILE, AGENT_WEEK_FILE } from '../src/data-layout';
import type { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppPorts } from '../src/open-school-app.types';
import { polisSource } from '../src/polis-source';
import { SilentLogger } from '../src/testing/silent-logger';
import { usersSource } from '../src/users-source';
import { OplogFiles } from './oplog-files';
import { SettlingApps } from './settling-apps';

// Предел и счёт агента на боевой сборке: вопрос идёт операцией `ask`, как у
// человека. Перезапуск — новая сборка на том же каталоге.

const LIMIT = 'На сегодня это всё: 20 вопросов в день. Завтра можно снова.';
const ID = {
  andrey: testUuid('person:andrey'),
  maria: testUuid('person:maria'),
  olga: testUuid('person:olga'),
  nina: testUuid('person:nina'),
  timur: testUuid('person:timur'),
};
type Key = keyof typeof ID;

/** Полночь школы (UTC+5) 26 декабря 2026, субботы. */
const MIDNIGHT = Date.UTC(2026, 11, 25, 19);
const DAY = 24 * 3_600_000;
const SCHOOL = { mentors: [ID.maria], organizers: [ID.olga] };

const said = (text: string): ScriptedReply => ({ kind: 'text', text });

const apps = new SettlingApps();
let tmp: TempDir;
let logger: SilentLogger;
let time: number;
let model: ScriptedAgentModel;
const built: OpenSchoolApp[] = [];

/** Сборка на каталоге теста: повторный вызов — перезапуск. */
const build = (
  ports: Omit<OpenSchoolAppPorts, 'eventBus'> = {},
  apiKey?: string,
) => {
  const app = apps.build(
    {
      mode: 'test',
      dbDir: tmp.path,
      users: usersSource(tmp.path, undefined),
      openPolis: polisSource(undefined),
      communityGroup: { id: 1, url: 'https://t.me/test-comm' },
      studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
      ...(apiKey === undefined ? {} : { agent: { apiKey } }),
    },
    {
      logger,
      clock: () => time,
      school: SCHOOL,
      jobStartDelayMs: 60_000,
      ...(apiKey === undefined ? { model } : {}),
      ...ports,
    },
  );
  built.push(app);
  return app;
};

/** Вопрос человека и текст ответа; `undefined` — неудача. */
const ask = async (app: OpenSchoolApp, key: Key, text = 'Где я?') => {
  const caller = expectOk(await app.callers.resolve(ID[key], testTrace()));
  expectOk(
    await app.apiApp.dispatch(
      AgentModuleDef,
      AskUcDef.command({ text, fresh: false }),
      caller,
      testTrace(),
    ),
  );
  const { answer } = expectOk(
    await app.apiApp.dispatch(
      AgentModuleDef,
      GetAnswerUcDef.command({}),
      caller,
      testTrace(),
    ),
  );
  return answer?.text;
};

const askTimes = async (app: OpenSchoolApp, key: Key, times: number) => {
  const answers: (string | undefined)[] = [];
  for (let n = 0; n < times; n++) {
    model.push(said(`Ответ ${n}`));
    answers.push(await ask(app, key));
  }
  return answers;
};

const usage = () => Bun.file(tmp.file('agent', 'usage.json')).json();
const settled = async () => {
  for (const app of built) await app.settled();
};

beforeEach(async () => {
  tmp = TempDir.create('open-school-app-usage-');
  logger = new SilentLogger();
  model = new ScriptedAgentModel();
  time = MIDNIGHT - DAY / 2;
  await Bun.write(
    tmp.file('users', 'users.json'),
    JSON.stringify(
      (['andrey', 'maria', 'olga', 'nina', 'timur'] as const).map((key, n) => ({
        uuid: ID[key],
        name: key,
        telegramId: 100 + n,
        createdAt: 0,
        updatedAt: 0,
        version: 0,
      })),
    ),
  );
  await Bun.write(
    tmp.file('members', 'members.json'),
    JSON.stringify([
      {
        uuid: ID.nina,
        roles: ['MODERATOR'],
        createdAt: 0,
        updatedAt: 0,
        version: 0,
      },
    ]),
  );
});

afterEach(async () => {
  await settled();
  built.length = 0;
  await apps.delivered();
  tmp.dispose();
});

describe('OpenSchoolApp: предел вопросов', () => {
  test('21-й вопрос — текст предела без модели; перезапуск предел держит; с полуночи школы — снова можно', async () => {
    const app = build();
    const answers = await askTimes(app, 'andrey', 20);
    expect(answers.at(-1)).toBe('Ответ 19');
    expect(model.requests).toHaveLength(20);

    expect(await ask(app, 'andrey')).toBe(LIMIT);
    time = MIDNIGHT - 1;
    expect(await ask(build(), 'andrey')).toBe(LIMIT);
    expect(model.requests).toHaveLength(20);

    time = MIDNIGHT;
    model.push(said('Новый день'));
    expect(await ask(build(), 'andrey')).toBe('Новый день');
  });

  test('предел у каждого свой', async () => {
    const app = build();
    await askTimes(app, 'andrey', 21);
    model = new ScriptedAgentModel();
    const other = build();
    expect(await askTimes(other, 'maria', 1)).toEqual(['Ответ 0']);
    expect(await ask(other, 'andrey')).toBe(LIMIT);
  });

  test.each(['maria', 'olga'] as const)(
    '%s без предела; роль сняли — предел действует',
    async (key) => {
      const answers = await askTimes(build(), key, 25);
      expect(answers.at(-1)).toBe('Ответ 24');
      expect(model.requests).toHaveLength(25);

      const plain = build({ school: { mentors: [], organizers: [] } });
      expect(await ask(plain, key)).toBe(LIMIT);
    },
  );

  test('модератор без предела; роль сняли — предел действует', async () => {
    const answers = await askTimes(build(), 'nina', 25);
    expect(answers.at(-1)).toBe('Ответ 24');

    await Bun.write(tmp.file('members', 'members.json'), '[]');
    expect(await ask(build(), 'nina')).toBe(LIMIT);
  });
});

describe('OpenSchoolApp: счёт агента', () => {
  test('исключение модели и пустой ответ — по неудаче, вопрос потрачен', async () => {
    const app = build();
    model.push(() => {
      throw new Error('сломалась');
    }, said(' '));
    await ask(app, 'andrey');
    await ask(app, 'andrey');
    await settled();

    const day = (await usage()).days['2026-12-25'];
    expect(day.failures).toBe(2);
    expect(day.people[ID.andrey]).toEqual({
      group: 'guest',
      questions: 2,
      refusals: 0,
    });
  });

  test('17 вызовов за один ответ — исполнены 16', async () => {
    model.push(
      {
        kind: 'calls',
        calls: Array.from({ length: 17 }, (_, n) => ({
          id: `c${n}`,
          tool: 'member__getMe',
          input: {},
        })),
      },
      said('Готово'),
    );
    expect(await ask(build(), 'andrey')).toBe('Готово');
    const read = model.requests[1]?.messages.at(-1);
    if (read?.role !== 'tools') throw new Error('инструменты не вызваны');
    expect(read.results.map(({ id }) => id)).toEqual(
      Array.from({ length: 16 }, (_, n) => `c${n}`),
    );
  });

  test('вызовы в последнем обращении — одна неудача', async () => {
    model.push(
      ...Array.from({ length: REQUESTS_PER_QUESTION }, (_, n) => ({
        kind: 'calls' as const,
        calls: [{ id: `c${n}`, tool: 'member__getMe', input: {} }],
      })),
    );
    expect(await ask(build(), 'andrey')).toBeUndefined();
    await settled();
    expect(model.requests).toHaveLength(REQUESTS_PER_QUESTION);
    expect((await usage()).days['2026-12-25'].failures).toBe(1);
  });

  test('вопроса и ответа нет ни в счёте, ни в логе', async () => {
    model.push(said('Ответ-про-Марию'));
    await ask(build(), 'andrey', 'Вопрос-про-Марию');
    await settled();
    await apps.delivered();

    const written = [
      JSON.stringify(await usage()),
      JSON.stringify(logger.records),
      ...(await new OplogFiles(tmp.path).lines()),
    ].join('\n');
    expect(written).toContain(ID.andrey);
    expect(written).not.toContain('про-Марию');
  });

  test('без ключа нет ни счёта, ни записи недели', async () => {
    const app = apps.build(
      {
        mode: 'test',
        dbDir: tmp.path,
        users: usersSource(tmp.path, undefined),
        openPolis: polisSource(undefined),
        communityGroup: { id: 1, url: 'https://t.me/test-comm' },
        studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
      },
      { logger },
    );
    built.push(app);
    await ask(app, 'andrey');
    await settled();
    for (const file of [AGENT_USAGE_FILE, AGENT_WEEK_FILE]) {
      expect(await Bun.file(tmp.file(file)).exists()).toBe(false);
    }
  });
});

describe('OpenSchoolApp: отчёт недели', () => {
  let fetched: { mockRestore(): void };
  let sent: string[];
  const notifyAdmins = async (text: string) => {
    sent.push(text);
    return true;
  };

  beforeEach(() => {
    sent = [];
    fetched = spyOn(globalThis, 'fetch').mockImplementation((async (
      url: string,
    ) =>
      url.endsWith('/user/balance')
        ? Response.json({
            is_available: true,
            balance_infos: [{ currency: 'USD', total_balance: '9.00' }],
          })
        : Response.json({
            choices: [{ finish_reason: 'stop', message: { content: 'Да' } }],
            usage: {
              prompt_tokens: 1_000_000,
              prompt_cache_hit_tokens: 0,
              completion_tokens: 100_000,
            },
          })) as unknown as typeof fetch);
  });
  afterEach(() => fetched.mockRestore());

  /** Старт сборки до конца первой проверки. */
  const started = async () => {
    const app = build({ notifyAdmins }, 'sk-test');
    app.start();
    await app.stop();
    await app.settled();
    return app;
  };

  test('через 7 суток от первого старта — один отчёт по сыгранным вопросам; перезапуск его не повторяет', async () => {
    // Пятница, 12:00 школы — 07:00 UTC, пик.
    const app = await started();
    await ask(app, 'andrey');
    await ask(app, 'timur');
    await ask(app, 'maria');
    time += 7 * DAY - 1;
    await started();
    expect(sent).toEqual([]);

    time += 1;
    await started();
    await started();
    expect(sent).toEqual([
      'Агент за неделю, 25 декабря – 1 января: 3 вопроса от 3 человек: студенты 0, гости 2, менторы 1, организаторы 0, модераторы 0. Предел дня — 0 раз. Не ответил — 0. Расход — $1,26.',
    ]);
  });

  test('запись недели: вопрос с токенами и ценой; ключа и номера Telegram в ней нет', async () => {
    const app = await started();
    await ask(app, 'andrey', 'Где я сейчас?');
    await settled();
    const text = await Bun.file(tmp.file(AGENT_WEEK_FILE)).text();
    expect(JSON.parse(text)).toMatchObject({
      askedBy: ID.andrey,
      question: 'Где я сейчас?',
      answer: 'Да',
      tokens: { hit: 0, miss: 1_000_000, output: 100_000 },
      // 07:00 UTC пятницы — пик.
      usd: expect.closeTo(0.42, 9),
    });
    expect(text).not.toContain('sk-test');
    expect(text).not.toContain('telegram');
  });

  test('администраторов нет — одно предупреждение при старте, проверок нет', async () => {
    const app = build({}, 'sk-test');
    app.start();
    await app.stop();
    await app.settled();
    expect(fetched).not.toHaveBeenCalled();
    expect(logger.records.filter(({ level }) => level === 'warn')).toHaveLength(
      1,
    );
    expect((await usage()).launchedAt).toBe(time);
  });
});
