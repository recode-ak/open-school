import { beforeEach, describe, expect, it } from 'bun:test';
import { RemindTasksJobDef, TaskModuleDef } from '@o-scl/domain/task';
import { Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import {
  makeTaskEnv,
  OUTCOME,
  REQUEST,
  REVIEW,
  STALLED,
  type TaskEnv,
} from '../../task.fixture';
import { RemindTasksJob } from './remind-tasks.job';

// Утренняя сводка: «пора», отбор, пауза и «первое» — тесты домена. Здесь —
// проводка: дела из polis одним чтением, решение на миг девяти, одна UoW на
// человека, повтор молчит, polis молчал — сводка приходит позже в тот же день.

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const NINE = Date.UTC(2026, 11, 19, 4);
const ME = testUuid(50);
const OTHER = testUuid(51);
const [T1, T2, T3] = [testUuid(701), testUuid(702), testUuid(703)];

let env: TaskEnv;

beforeEach(() => {
  env = makeTaskEnv(NINE + 5 * 60 * 1000);
});

const run = async () =>
  expectOk(
    await new RemindTasksJob(env.deps, TaskModuleDef).handle(
      Trace.forJob(RemindTasksJobDef),
    ),
  );
/** Дело ждёт 4 суток, не напоминали. */
const task = (key: string, personIds: string[], more: object = {}) => ({
  kind: REQUEST,
  key,
  personIds,
  since: NINE - 4 * DAY,
  ...more,
});
/** Кому какая сводка ушла. */
const summaries = () =>
  env
    .named('remindersDue')
    .map((p) => [
      p.executorId,
      (p.tasks as { taskId: string }[]).map((t) => t.taskId),
    ]);

describe('RemindTasksJob', () => {
  it('сводка — одна на человека, отметка на миг девяти у всех её задач', async () => {
    env.polis.seed(
      task('a', [ME]),
      task('b', [ME], { kind: OUTCOME, since: NINE - 5 * DAY }),
      task('c', [OTHER]),
      task('урок', [ME], { kind: 'study.lesson' }),
    );

    await run();

    expect(summaries()).toEqual([
      [ME, [T2, T1]],
      [OTHER, [T3]],
    ]);
    expect(
      await Promise.all([
        env.remindedAt(T1, ME),
        env.remindedAt(T2, ME),
        env.remindedAt(T3, OTHER),
      ]),
    ).toEqual([NINE, NINE, NINE]);
  });

  it('ночью вышел срок, сверка ещё не закрыла — в сводке дела нет и в числе', async () => {
    env.polis.seed(
      task('a', [ME]),
      task('b', [ME], { kind: REVIEW, expiresAt: NINE - 6 * HOUR }),
    );

    await run();

    expect(
      env.named('remindersDue').map((p) => [p.executorId, p.total]),
    ).toEqual([[ME, 1]]);
    expect(summaries()).toEqual([[ME, [T1]]]);
  });

  it('сводка запоздала, срок вышел после девяти — дела в ней нет', async () => {
    env = makeTaskEnv(NINE + 2 * HOUR);
    env.polis.seed(
      task('a', [ME]),
      task('b', [ME], { kind: REVIEW, expiresAt: NINE + HOUR }),
    );

    await run();

    expect(summaries()).toEqual([[ME, [T1]]]);
  });

  it('следующий прогон того же дня — ни записей, ни событий', async () => {
    env.polis.seed(task('a', [ME]), task('b', [OTHER]));
    await run();
    const saved = env.marks.saved.length;
    const events = env.ctx.published.length;

    await run();

    expect(env.marks.saved).toHaveLength(saved);
    expect(env.ctx.published).toHaveLength(events);
  });

  it('polis молчал в девять — отказ прогона; ответил — сводка в тот же день', async () => {
    env.polis.seed(task('a', [ME])).silence();
    expect((await run()).failed).toBe(1);
    expect(env.ctx.published).toEqual([]);

    env.polis.recover();
    await run();

    expect(summaries()).toEqual([[ME, [T1]]]);
  });

  it.each([
    ['до девяти', NINE - 1],
    ['с двадцати одного', NINE + 12 * HOUR],
  ])('%s — ничего, и polis не спрошен', async (_, at) => {
    env = makeTaskEnv(at);
    env.polis.seed(task('a', [ME])).silence();

    expect(await run()).toEqual({ processed: 0, failed: 0 });
  });

  it('только свежая задача и задача своей цепочки касаний — ничего', async () => {
    env.polis.seed(
      task('a', [ME], { since: NINE - DAY }),
      task('b', [ME], { kind: STALLED, since: NINE - 20 * DAY }),
    );

    await run();

    expect(env.marks.saved).toEqual([]);
  });

  it('два организатора на одной заявке — две сводки, first один раз', async () => {
    env.polis.seed(task('request-1', [ME, OTHER]));

    await run();

    expect(env.named('reminded').map((p) => p.first)).toEqual([true, false]);
    expect(summaries()).toHaveLength(2);
  });

  it('сбой записи у одного — failed, другому сводка ушла; повтор дошлёт первому', async () => {
    env.polis.seed(task('a', [ME]), task('b', [OTHER]));
    await run();
    const mine = await env.marks.findOne(T1, ME);
    env = makeTaskEnv(NINE + 7 * DAY);
    env.polis.seed(task('a', [ME]), task('b', [OTHER]));
    env.marks.seed(mine!.snapshot()).failOn(mine!.uuid);

    const report = await run();

    expect(report.failed).toBe(1);
    expect(summaries()).toEqual([[OTHER, [T2]]]);
  });

  it('весь прогон — в очереди tasks', async () => {
    await run();

    expect(env.taskTurns.taken).toEqual(['tasks']);
  });
});
