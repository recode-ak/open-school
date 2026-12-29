import { beforeEach, describe, expect, it } from 'bun:test';
import { CoreErrors, type DomainError, err, ok } from 'dmg-core';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { AppTaskList } from './app-task-list';
import type { AppTaskRow, HeldAppTask } from './app-task-list.types';
import { AppTaskSyncer } from './app-task-syncer';
import type { AppTaskSyncOptions } from './app-task-syncer.types';

const KIND = 'stream.groupOutsider';
const AT = 1000;
const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });

const row = (key: string, since = 1): AppTaskRow => ({
  ...{ key, text: 'Дело', refs: {}, since },
  ...{ personIds: [testUuid(1)], polisId: testUuid(3) },
});
const held = (key: string, since = 1, expiresAt?: number): HeldAppTask => ({
  polis: { polisId: testUuid(3) },
  text: 'Дело',
  app: { kind: KIND, key, refs: {}, since, ...(expiresAt && { expiresAt }) },
  people: [{ person: { personId: testUuid(1) } }],
});

let open: HeldAppTask[];
let refusal: { step: string; error: DomainError } | undefined;
let synced: { opened: number; closed: number; refused: never[] };
let asked: unknown[];
let noted: unknown[];

beforeEach(() => {
  open = [];
  refusal = undefined;
  synced = { opened: 0, closed: 0, refused: [] };
  asked = [];
  noted = [];
});

const run = (rows: AppTaskRow[], options?: AppTaskSyncOptions) => {
  const answer = <T>(step: string, said: unknown, value: T) => {
    asked.push([step, said]);
    return refusal?.step === step ? err(refusal.error) : ok(value);
  };
  return new AppTaskSyncer({
    list: async (kind) => answer('list', kind, open),
    close: async (task) => answer('close', task, {}),
    sync: async (input) => answer('sync', input, synced),
    logger: {
      info: (...line) => noted.push(['info', ...line]),
      warn: (...line) => noted.push(['warn', ...line]),
    },
    name: 'syncTasks',
  }).run(AppTaskList.of(KIND, rows), AT, options);
};

describe('AppTaskSyncer', () => {
  it('ждут с другого мига — прежнее закрыто до полного списка', async () => {
    open = [held('а'), held('б')];

    expectOk(await run([row('а', 2), row('б')]));

    expect(asked).toEqual([
      ['list', KIND],
      ['close', { kind: KIND, key: 'а', outcome: 'cancelled' }],
      ['sync', { kind: KIND, items: [row('а', 2), row('б')] }],
    ]);
  });

  it('тихо — polis просят людям не сообщать', async () => {
    expectOk(await run([row('а')], { quiet: true }));

    expect(asked.at(-1)).toEqual([
      'sync',
      { kind: KIND, items: [row('а')], quiet: true },
    ]);
  });

  it('срок вышел — закрыто по сроку; рано по часам — названо как лежит', async () => {
    open = [held('а', 1, AT)];

    expectOk(await run([]));
    expect(asked[1]).toEqual([
      'close',
      { kind: KIND, key: 'а', outcome: 'expired' },
    ]);

    asked = [];
    expectOk(await run([], { holdExpired: true }));
    expect(asked).toEqual([
      ['list', KIND],
      ['sync', { kind: KIND, items: [{ ...row('а'), expiresAt: AT }] }],
    ]);
  });

  it.each([
    ['list', 1],
    ['close', 2],
    ['sync', 3],
  ])(
    'polis отказал на шаге %s — дальше не идёт, отказ у задания',
    async (step, calls) => {
      open = [held('а')];
      refusal = { step, error: SILENT };

      expectErr(await run([row('а', 2)]), 'SERVICE_UNAVAILABLE');

      expect(asked).toHaveLength(calls);
    },
  );

  it('перемены и невзятые строки — в журнале; без перемен журнал молчит', async () => {
    expectOk(await run([row('а')]));
    expect(noted).toEqual([]);

    synced = {
      ...{ opened: 2, closed: 1 },
      refused: [{ key: 'а', code: 'POLIS_CLOSED' }] as never[],
    };
    expectOk(await run([row('а')]));

    expect(noted).toEqual([
      ['warn', 'syncTasks', `Задачу ${KIND} а polis не взял: POLIS_CLOSED`],
      [
        'info',
        'syncTasks',
        'Сверка задач: открыто 2, закрыто 1',
        { kind: KIND },
      ],
    ]);
  });
});
