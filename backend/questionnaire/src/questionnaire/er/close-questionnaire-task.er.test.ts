import { beforeEach, describe, expect, it } from 'bun:test';
import {
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireEvents,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import {
  makeEnv,
  OWNER_INFO,
  QUESTIONNAIRE,
  RESPONDENT,
} from '../uc/questionnaire-uc.fixture';
import { CloseQuestionnaireTaskEr } from './close-questionnaire-task.er';

// Анкета завершена или прервана → задача «Завершить анкету» уходит:
// `closeTasks` по анкете — завершённая «решено», прерванная по любой причине
// «отменено».

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseQuestionnaireTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    QuestionnaireModuleDef,
  );

function envelope<E extends { name: string; payload: unknown }>(event: E) {
  return {
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: QUESTIONNAIRE,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  } as const;
}

const facts = {
  questionnaireId: QUESTIONNAIRE,
  respondentId: RESPONDENT,
  kind: 'standard',
  ownerInfo: OWNER_INFO,
} as const;

const completed = () =>
  envelope(QuestionnaireEvents.completed.make({ ...facts }));
const abandoned = (reason: 'by_user' | 'timeout') =>
  envelope(QuestionnaireEvents.abandoned.make({ ...facts, reason }));

const close = (outcome: 'done' | 'cancelled') => [
  'closeTasks',
  { kind: QUESTIONNAIRE_TASK_KINDS.complete, key: QUESTIONNAIRE, outcome },
];

describe('CloseQuestionnaireTaskEr', () => {
  it('completed → closeTasks(done) по анкете', async () => {
    expectOk(await er().handle(completed()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      close('done'),
    ]);
  });

  it.each(['by_user', 'timeout'] as const)(
    'abandoned (%s) → closeTasks(cancelled) по анкете',
    async (reason) => {
      expectOk(await er().handle(abandoned(reason)));

      expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual(
        [close('cancelled')],
      );
    },
  );

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(completed()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'closeQuestionnaireTask',
      }),
    );
  });
});
