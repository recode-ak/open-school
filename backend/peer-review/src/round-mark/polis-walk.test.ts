import { beforeEach, describe, expect, it } from 'bun:test';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import { testAppContext } from 'dmg-core/testing';
import { PolisWalk } from './polis-walk';
import { jobRun, silent } from './round-mark.fixture';

// Обход заданий по кругам: молчание polis, сбой одной записи, передышка.

type Answer = Result<boolean, DomainError>;

let ctx: ReturnType<typeof testAppContext>;
let walk: PolisWalk;
let paused: number;
let asked: Answer[];

const go = (...answers: Answer[]) =>
  walk.over(jobRun(), ok(answers), {
    keyOf: (answer) => String(answers.indexOf(answer)),
    step: async (answer) => {
      asked.push(answer);
      return answer;
    },
  });
/** Прогон по кругам, часть которых молчит; ответ — счёт и кого спросили. */
const pass = async (rounds: string, mute: string) => {
  const names: string[] = [];
  const { processed, failed } = await walk.over(jobRun(), ok([...rounds]), {
    keyOf: (name) => name,
    step: async (name) => {
      names.push(name);
      return mute.includes(name) ? silent() : ok(true);
    },
  });
  return [names.join(''), processed, failed];
};
const broken = () => CoreErrors.SERVER_INTERNAL.err();
const said = () => ctx.logs.map(({ level, message }) => [level, message]);

beforeEach(() => {
  ctx = testAppContext();
  paused = 0;
  asked = [];
  const pause = async () => {
    paused++;
  };
  walk = new PolisWalk({ app: ctx.app, pause }, 'job', 'скажет следующий');
});

describe('PolisWalk', () => {
  it('в счёт идёт изменённое; передышка — после него и не в конце', async () => {
    const res = await go(ok(true), ok(false), ok(true), ok(true));

    expect(res).toEqual({ processed: 3, failed: 0 });
    expect(paused).toBe(2);
  });

  it('сбой одного — остальных обходит', async () => {
    expect(await go(broken(), ok(true))).toEqual({ processed: 1, failed: 1 });
    expect(said()).toEqual([]);
  });

  it('polis замолчал — остальных не спрашивает; строка одна за всё молчание', async () => {
    expect(await go(ok(true), silent(), ok(true))).toEqual({
      ...{ processed: 1, failed: 1 },
    });
    expect(asked).toHaveLength(2);
    await walk.over(jobRun(), silent(), {
      keyOf: String,
      step: async () => ok(true),
    });
    const line = ['warn', 'polis не отвечает: скажет следующий'];
    expect(said()).toEqual([line]);

    await go(ok(true));
    await go(silent());
    expect(said()).toEqual([line, line]);
  });

  // Сбой polis на одном круге приходит тем же кодом, что молчание
  it('молчит всегда один — за два прогона обойдены остальные', async () => {
    expect(await pass('абв', 'а')).toEqual(['а', 0, 1]);
    expect(await pass('абв', 'а')).toEqual(['бва', 2, 1]);
  });

  it('молчат двое — остальных не держат и уступают друг другу', async () => {
    await pass('абв', 'аб');
    await pass('абв', 'аб');

    expect(await pass('абв', 'аб')).toEqual(['ва', 1, 1]);
    expect(await pass('аб', 'а')).toEqual(['ба', 1, 1]);
  });

  it('ответил — место в очереди прежнее', async () => {
    await pass('аб', 'а');
    await pass('аб', '');

    expect(await pass('аб', '')).toEqual(['аб', 2, 0]);
  });

  it('прочитать не вышло: молчание — не сбой, другой отказ — сбой', async () => {
    const step = { keyOf: String, step: async () => ok(true) };

    expect(await walk.over(jobRun(), silent(), step)).toEqual({
      ...{ processed: 0, failed: 0 },
    });
    expect(await walk.over(jobRun(), broken(), step)).toEqual({
      ...{ processed: 0, failed: 1 },
    });
  });
});
