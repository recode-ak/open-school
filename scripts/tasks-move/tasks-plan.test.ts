import { describe, expect, it } from 'bun:test';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import { ANNA, DAY, item, listsOf, NOW, oldTask } from './tasks-move.test-kit';
import { TasksPlan } from './tasks-plan';

const { completable, studentIdle, outcomeDue } = STREAM_TASK_KINDS;
const plan = (
  items: Parameters<typeof listsOf>[0],
  old: Parameters<typeof oldTask>[] = [],
) =>
  new TasksPlan(
    { lists: listsOf(items), problems: [] },
    old.map((it) => oldTask(...it)),
  );
const keysOf = (it: TasksPlan, kind: string) =>
  it
    .lists()
    .find((list) => list.kind === kind)
    ?.items.map(({ key }) => key);

describe('TasksPlan', () => {
  it('«Завершить поток» не открывать, пока полис занят другим делом плана', () => {
    const other = testUuid('polis:другой');
    const it = plan({
      [completable]: [item('a'), item('b', { polisId: other })],
      [studentIdle]: [item('x')],
    });

    expect(keysOf(it, completable)).toEqual(['b']);
    expect(keysOf(it, studentIdle)).toEqual(['x']);
  });

  it('все виды по разу и без отказов — помех нет', () => {
    expect(plan({}).problems()).toEqual([]);
  });

  it('вид не сверен, сверен дважды, незнаком, задание отказало — помеха', () => {
    const [first, second, ...rest] = listsOf();
    if (!first || !second) throw new Error('видов нет');
    const lists = [first, first, ...rest, { kind: 'study.lesson', items: [] }];

    const said = new TasksPlan({ lists, problems: ['x: отказов 1'] }, []);

    expect(said.problems()).toEqual([
      'x: отказов 1',
      `${second.kind}: сверка вида не прошла`,
      `${first.kind}: лишняя сверка`,
      'study.lesson: лишняя сверка',
    ]);
  });

  it('отчёт: на человека, что нового, что ушло и чей миг сдвинулся', () => {
    const said = plan(
      {
        [studentIdle]: [item('x'), item('y', { since: NOW - 3 * DAY })],
        [outcomeDue]: [item('z', { personIds: [ANNA] })],
      },
      [
        [studentIdle, 'x', { remindedAt: NOW }],
        [studentIdle, 'y'],
        [outcomeDue, 'z'],
        [outcomeDue, 'w', { status: 'closed', remindedAt: NOW }],
      ],
    ).report();

    expect(said).toContain(`  ${studentIdle}: задач 2`);
    expect(said.slice(-5)).toEqual([
      'Всего людям: 3, в прежнем файле открыто 3',
      '  те же: 2; ждут с другого мига: 1, разница до 2 сут',
      `  новые: 1 (${outcomeDue} 1)`,
      `  больше не ждут: 1 (${outcomeDue} 1)`,
      'Напоминали: 2',
    ]);
  });
});
