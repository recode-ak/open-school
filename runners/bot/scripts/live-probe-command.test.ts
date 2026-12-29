import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TempDir } from 'dmg-core/testing';
import type { ProbeNetwork } from './live-probe.types';
import { LiveProbeCommand } from './live-probe-command';

// Команда целиком: боевой `DeepSeekModel` над миром пробы, сеть подменена.

// Весь набор сам идёт около 3 с: под нагрузкой полного гейта 5 с мало.
setDefaultTimeout(60_000);

const KEY = 'sk-test-7Q';

let tmp: TempDir;
let stateDir: string;
let bodies: string[];

/** Поставщик: отвечает словами и называет расход. */
const network: ProbeNetwork = async (_url, { body }) => {
  bodies.push(String(body));
  return Response.json({
    choices: [{ finish_reason: 'stop', message: { content: 'Не знаю.' } }],
    usage: {
      prompt_tokens: 10_000,
      prompt_cache_hit_tokens: 9000,
      completion_tokens: 200,
    },
  });
};
const command = (args: string[], over: { network?: ProbeNetwork } = {}) =>
  LiveProbeCommand.parse(args, { DEEPSEEK_API_KEY: KEY }, stateDir, {
    network,
    ...over,
  });

beforeEach(() => {
  tmp = TempDir.create('live-probe-command-');
  stateDir = join(tmp.path, 'state');
  bodies = [];
});
afterEach(() => tmp.dispose());

describe('LiveProbeCommand', () => {
  test.each<[string, string[], Record<string, string>, string]>([
    ['нет ключа', ['--all'], {}, 'DEEPSEEK_API_KEY'],
    ['пустой ключ', ['--all'], { DEEPSEEK_API_KEY: '' }, 'DEEPSEEK_API_KEY'],
    ['негодный ключ', ['--all'], { DEEPSEEK_API_KEY: 'клю ч' }, 'ключ'],
    ['не сказано, что спросить', [], { DEEPSEEK_API_KEY: KEY }, '--only'],
    ['нет вопроса', ['--only', 'us99'], { DEEPSEEK_API_KEY: KEY }, 'us99'],
    [
      'размышление словом',
      ['--all', '--thinking', 'да'],
      { DEEPSEEK_API_KEY: KEY },
      '--thinking',
    ],
    [
      'предел вывода не числом',
      ['--all', '--max-tokens', '0'],
      { DEEPSEEK_API_KEY: KEY },
      '--max-tokens',
    ],
  ])('%s — отказ, каталог не создан', (_, args, env, words) => {
    const parse = () => LiveProbeCommand.parse(args, env, stateDir);
    expect(parse).toThrow(words);
    if (env.DEEPSEEK_API_KEY) expect(parse).not.toThrow(env.DEEPSEEK_API_KEY);
    expect(existsSync(stateDir)).toBe(false);
  });

  test('часть набора: история целиком и вопрос по id; отчёт человеку', async () => {
    const { file, stopped } = await command(['--only', 'us5,us3-1']).run();
    expect(stopped).toBeUndefined();
    expect(bodies).toHaveLength(4);

    const report = readFileSync(file, 'utf8');
    for (const words of [
      'us3-1',
      'Где я остановился?',
      'Андрей',
      '> Не знаю.',
      'не прочитано: getUserStudy',
      '9000',
      'Цена вопроса',
      '90%',
    ]) {
      expect(report).toContain(words);
    }
    const files = readdirSync(stateDir).map((name) =>
      readFileSync(join(stateDir, name), 'utf8'),
    );
    expect(files.join('\n')).not.toContain(KEY);
  });

  test('настройки по умолчанию — тело боевое; заданные — в теле', async () => {
    await command(['--only', 'us5-1']).run();
    await command([
      '--only',
      'us5-1',
      '--thinking',
      'off',
      '--max-tokens',
      '4000',
    ]).run();
    const [usual, tuned] = bodies.map((body) => JSON.parse(body));
    expect(Object.keys(usual)).toEqual(['model', 'messages', 'tools']);
    expect(tuned).toMatchObject({
      thinking: { type: 'disabled' },
      max_tokens: 4000,
    });
  });

  test('предел посреди набора: дальше не спрашивает, отчёт есть', async () => {
    // Расхода поставщик не назвал — запас каждого обращения остаётся.
    const silent: ProbeNetwork = async (_url, { body }) => {
      bodies.push(String(body));
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: 'Да.' } }],
      });
    };
    const first = await command(['--all'], { network: silent }).run();
    expect(first.stopped).toContain('$1');
    expect(bodies.length).toBeLessThan(13);
    expect(readFileSync(first.file, 'utf8')).toContain('Остановлено');

    const asked = bodies.length;
    const second = await command(['--only', 'us5-1']).run();
    expect(second.stopped).toContain('$1');
    expect(bodies).toHaveLength(asked);
  });
});
