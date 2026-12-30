import { beforeEach, describe, expect, it } from 'bun:test';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import type { JobRun } from 'dmg-core/app';
import { testAppContext, testTrace } from 'dmg-core/testing';
import { PolisWalk } from './polis-walk';
import { silent } from './round-mark.fixture';

// Обход заданий по кругам: молчание polis, сбой одной записи, передышка.

type Answer = Result<boolean, DomainError>;

let ctx: ReturnType<typeof testAppContext>;
let walk: PolisWalk;
let paused: number;
let asked: Answer[];

/** `forEach` настоящего задания без записи: считает сбои. */
const job: JobRun = {
  trace: testTrace(),
  forEach: async (items, step) => {
    let failed = 0;
    for (const item of items) {
      if (!(await step(item, undefined as never)).ok) failed++;
    }
    return { processed: items.length - failed, failed };
  },
};
const go = (...answers: Answer[]) =>
  walk.over(job, ok(answers), async (answer) => {
    asked.push(answer);
    return answer;
  });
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
      ...{ processed: 1, failed: 0 },
    });
    expect(asked).toHaveLength(2);
    await walk.over(job, silent(), async () => ok(true));
    const line = ['warn', 'polis не отвечает: скажет следующий'];
    expect(said()).toEqual([line]);

    await go(ok(true));
    await go(silent());
    expect(said()).toEqual([line, line]);
  });

  it('прочитать не вышло: молчание — не сбой, другой отказ — сбой', async () => {
    const step = async () => ok(true);

    expect(await walk.over(job, silent(), step)).toEqual({
      ...{ processed: 0, failed: 0 },
    });
    expect(await walk.over(job, broken(), step)).toEqual({
      ...{ processed: 0, failed: 1 },
    });
  });
});
