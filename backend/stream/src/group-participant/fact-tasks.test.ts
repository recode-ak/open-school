import { beforeEach, describe, expect, it } from 'bun:test';
import { type AppTask, AppTaskDiff } from '@o-scl/domain/projects/contract';
import { CoreErrors, type DomainError, err, ok } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { FactTasks } from './fact-tasks';

const task = (key: string): AppTask => ({
  ...{ kind: 'stream.groupOutsider', key, text: 'Дело', refs: {}, since: 1 },
  ...{ personIds: [testUuid(1)], polisId: testUuid(3) },
});
const TEXT = 'Факт записан, а дело в polis — нет: исправит сверка';

let refusals: Record<string, DomainError>;
let asked: string[];
let noted: unknown[];

beforeEach(() => {
  refusals = {};
  asked = [];
  noted = [];
});

const follow = (before: string[], after: string[]) => {
  const answer = async (step: string, key: string) => {
    asked.push(`${step} ${key}`);
    const refusal = refusals[key];
    return refusal ? err(refusal) : ok();
  };
  return new FactTasks({
    open: ({ key }) => answer('open', key),
    close: ({ key, outcome }) => answer(`close ${outcome}`, key),
    logger: {
      warn: (...line) => noted.push(['warn', ...line]),
      error: (...line) => noted.push(['error', ...line]),
    },
    name: 'acceptGroupJoin',
  }).follow(new AppTaskDiff(before.map(task), after.map(task)));
};
const line = (level: string, key: string, code: string) => [
  ...[level, 'acceptGroupJoin', TEXT],
  { kind: 'stream.groupOutsider', key, code },
];

describe('FactTasks', () => {
  it('сначала снимает лишнее, потом открывает новое; прежнего не трогает', async () => {
    await follow(['а', 'б'], ['б', 'в']);

    expect(asked).toEqual(['close cancelled а', 'open в']);
    expect(noted).toEqual([]);
  });

  it('polis молчит — строка в журнале, дальше не спрашивает', async () => {
    refusals.а = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });

    await follow(['а'], ['б']);

    expect(asked).toEqual(['close cancelled а']);
    expect(noted).toEqual([line('warn', 'а', 'SERVICE_UNAVAILABLE')]);
  });

  it('прочий отказ — ошибка в журнале, остальные дела записаны', async () => {
    refusals.а = CoreErrors.SERVER_INTERNAL.make();

    await follow(['а'], ['б']);

    expect(asked).toEqual(['close cancelled а', 'open б']);
    expect(noted).toEqual([line('error', 'а', 'SERVER_INTERNAL')]);
  });
});
