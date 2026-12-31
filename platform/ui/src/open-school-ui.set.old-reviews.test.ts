import { describe, expect, test } from 'bun:test';
import { OpenSchoolAgentManifest, OpenSchoolAppDef } from '@o-scl/domain';
import {
  ListPersonReviewsUcDef,
  ListStreamReviewsUcDef,
  PeerReviewModuleDef,
  ReviewEvents,
  ReviseReviewUcDef,
  RoundMarkEvents,
  SayOwnReviewWordUcDef,
} from '@o-scl/domain/peer-review/contract';
import {
  FinishAnswerUcDef,
  ListPersonAnswersUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { TaskMarkEvents } from '@o-scl/domain/task/contract';
import { OpenSchoolUiSetDef } from './open-school-ui.set';

// Прежние отзывы и окна лежат в коде до уборки (D-DEBT-82), и ни человек, ни
// агент до них не дойдут: операций не зовёт никто, событий никто не слушает.

/** Всё, на что ссылается описание, на любой глубине. */
const reachedFrom = (root: unknown): ReadonlySet<unknown> => {
  const seen = new Set<unknown>();
  const queue = [root];
  for (const node of queue) {
    if (typeof node !== 'object' || node === null || seen.has(node)) continue;
    seen.add(node);
    queue.push(...Object.values(node));
  }
  return seen;
};

const NEW = [
  ...[ListPersonReviewsUcDef, ListStreamReviewsUcDef],
  ...[ReviseReviewUcDef, SayOwnReviewWordUcDef],
];
const OLD_OPERATIONS = PeerReviewModuleDef.useCases.filter(
  (def) => !NEW.some((it) => it.name === def.name),
);
const OLD_EVENTS = [
  ...Object.values(ReviewEvents),
  // Конец окна говорит сам круг — `RoundMarkEvents.missed`
  TaskMarkEvents.expired,
];

const { modules: uiModules } = OpenSchoolUiSetDef;
const { modules } = OpenSchoolAppDef;
const UI = reachedFrom(uiModules);

const namesIn = (
  reached: ReadonlySet<unknown>,
  defs: readonly { readonly name: string }[],
) => defs.filter((def) => reached.has(def)).map(({ name }) => name);

describe('прежние отзывы до уборки', () => {
  test('прежних операций десять; ни экран, ни кнопка, ни сообщение их не зовут', () => {
    expect(OLD_OPERATIONS).toHaveLength(10);

    expect(namesIn(UI, OLD_OPERATIONS)).toEqual([]);
    // Обход видит операции: нынешние — на экранах отзывов
    expect(namesIn(UI, [FinishAnswerUcDef, ListPersonAnswersUcDef])).toEqual([
      'finishAnswer',
      'listPersonAnswers',
    ]);
  });

  test('ни агент, ни другие операции, реакции и задания школы их не зовут', () => {
    const operations = modules.flatMap(({ useCases, reactions, jobs }) => [
      ...useCases,
      ...reactions,
      ...jobs,
    ]);
    const calls = reachedFrom(
      operations.map((def) => ('calls' in def ? def.calls : [])),
    );
    const agent = new Set<unknown>(OpenSchoolAgentManifest.operations);

    expect(namesIn(calls, OLD_OPERATIONS)).toEqual([]);
    expect(namesIn(agent, OLD_OPERATIONS)).toEqual([]);
    expect(namesIn(calls, [ListPersonAnswersUcDef])).toHaveLength(1);
    expect(namesIn(agent, NEW)).toHaveLength(2);
  });

  test('событий прежних отзывов и «срок задачи вышел» не слушает никто', () => {
    const heard = new Set<unknown>([
      ...uiModules.flatMap(({ notifications }) =>
        notifications.map(({ event }) => event),
      ),
      ...modules.flatMap(({ reactions }) =>
        reactions.flatMap<unknown>((def) => ('on' in def ? def.on : [])),
      ),
    ]);

    expect(namesIn(heard, OLD_EVENTS)).toEqual([]);
    expect(
      namesIn(heard, [RoundMarkEvents.missed, TaskMarkEvents.opened]),
    ).toHaveLength(2);
  });
});
