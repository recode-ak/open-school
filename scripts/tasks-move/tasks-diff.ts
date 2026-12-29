import { isDeepStrictEqual } from 'node:util';
import type { AppTaskSync } from '@o-scl/domain/projects/contract';
import type { SeenTask } from './tasks-move.types';

type Fields = Readonly<Record<string, unknown>>;

/**
 * Списки против того, что лежит в polis: пусто — сверка с этими списками ничего
 * не откроет и не закроет.
 *
 * @see ./tasks-diff.test.ts
 */
export class TasksDiff {
  constructor(
    private readonly lists: readonly AppTaskSync[],
    private readonly seen: readonly SeenTask[],
  ) {}

  lines(): readonly string[] {
    const wanted = new Map(
      this.lists.flatMap(({ kind, items }) =>
        items.map((item) => [`${kind} ${item.key}`, TasksDiff.wanted(item)]),
      ),
    );
    const kinds = new Set(this.lists.map(({ kind }) => kind));
    const found = new Map(
      this.seen
        .filter(({ app }) => app !== undefined && kinds.has(app.kind))
        .map((it) => [`${it.app?.kind} ${it.app?.key}`, TasksDiff.found(it)]),
    );
    return [
      ...[...wanted].flatMap(([id, item]) => {
        const there = found.get(id);
        if (there === undefined) return [`${id}: в polis нет`];
        const wrong = Object.keys(item).filter(
          (name) => !isDeepStrictEqual(item[name], there[name]),
        );
        return wrong.length > 0 ? [`${id}: не то — ${wrong.join(', ')}`] : [];
      }),
      ...[...found.keys()]
        .filter((id) => !wanted.has(id))
        .map((id) => `${id}: в polis лишняя`),
    ];
  }

  private static wanted(item: AppTaskSync['items'][number]): Fields {
    return {
      текст: item.text,
      ссылки: item.refs,
      люди: [...new Set(item.personIds)].sort(),
      полис: item.polisId,
      цель: item.goalId,
      'ждёт с': item.since,
      'сделать до': item.due,
      срок: item.expiresAt,
    };
  }

  private static found({
    text,
    polis,
    goal,
    due,
    app,
    people,
  }: SeenTask): Fields {
    return {
      текст: text,
      ссылки: app?.refs,
      люди: (people ?? []).map(({ person }) => person.personId).sort(),
      полис: polis.polisId,
      цель: goal?.projectId,
      'ждёт с': app?.since,
      'сделать до': due,
      срок: app?.expiresAt,
    };
  }
}
