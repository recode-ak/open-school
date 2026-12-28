import { describe, expect, test } from 'bun:test';
import { OpenSchoolAppDef } from '@o-scl/domain';
import {
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';

type Operation = {
  readonly name: string;
  readonly calls?: readonly Operation[];
};

/**
 * Кто пишет дела в polis, держит очередь `tasks` до конца операции. Настоящий
 * `Lock` повторно не входит: позови такая операция другую такую же — обе
 * повиснут без ошибки, и встанут все дела школы. Фейк очередей ловит это только
 * внутри одного модуля, а вызов идёт через соседей — потому проверка по всей
 * сборке.
 */
describe('очередь `tasks` не берётся из-под неё самой', () => {
  const WRITES: ReadonlySet<string> = new Set([
    OpenAppTaskUcDef.name,
    CloseAppTaskUcDef.name,
    SyncAppTasksUcDef.name,
  ]);
  const writes = ({ calls = [] }: Operation) =>
    calls.some(({ name }) => WRITES.has(name));

  /** Пути от операции до другой, которая тоже пишет дела. */
  const nested = (from: Operation, path: string): string[] =>
    (from.calls ?? []).flatMap((call) => {
      const next = `${path} → ${call.name}`;
      return writes(call) ? [next] : nested(call, next);
    });

  const writers = OpenSchoolAppDef.modules.flatMap(
    ({ name, useCases = [], reactions = [], jobs = [] }) =>
      [...useCases, ...reactions, ...jobs]
        .filter(writes)
        .map((operation) => ({ name: `${name}/${operation.name}`, operation })),
  );

  test('пишущие дела операции в сборке есть', () => {
    expect(writers.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        'questionnaire/startQuestionnaire',
        'peer-review/createStudentCampaign',
        'stream/completeStream',
      ]),
    );
  });

  test.each(writers)('$name не зовёт другую пишущую', ({ name, operation }) => {
    expect(nested(operation, name)).toEqual([]);
  });
});
