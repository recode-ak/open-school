import { beforeEach, describe, expect, it } from 'bun:test';
import {
  GroupParticipantEvents,
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { type EnvelopeOf, ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectIdempotentReaction,
  expectOk,
  StubFacade,
  TEST_NOW,
} from 'dmg-core/testing';
import {
  makeEnv,
  OTHER_USER,
  PARTICIPANT,
  USER,
  withSchool,
} from '../group-participant-uc.fixture';
import { OpenOutsiderTasksEr } from './open-outsider-tasks.er';

// Вошёл участник без основания → задача каждому организатору школы через фасад задач
// (`StubFacade` по Def, ARC-06). Ветки открытия (новая, обновлённая, повтор
// исполнителя) держит `TaskOpeningDcs` модуля задач.

const ORGANIZER_A = USER;
const ORGANIZER_B = OTHER_USER;
const OUTSIDER = '31313131-3131-4313-8313-313131313131';

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;
/** Открытые задачи глазами стаба: вход `openTasks`, без повторов. */
let opened: Set<string>;

beforeEach(() => {
  env = makeEnv();
  opened = new Set();
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, (input) => {
    opened.add(JSON.stringify(input));
    return ok({});
  });
});

const er = () =>
  new OpenOutsiderTasksEr(
    {
      ...withSchool(env, { organizerIds: () => [ORGANIZER_A, ORGANIZER_B] }),
      facades: new ModuleFacades([tasks]),
    },
    StreamModuleDef,
  );

function joined(): EnvelopeOf<typeof GroupParticipantEvents.outsiderJoined> {
  return {
    ...GroupParticipantEvents.outsiderJoined.make({
      participantId: PARTICIPANT,
      userId: OUTSIDER,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: PARTICIPANT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  };
}

describe('OpenOutsiderTasksEr', () => {
  it('outsiderJoined → openTasks вида groupOutsider организаторам от имени системы, громко (без quiet)', async () => {
    expectOk(await er().handle(joined()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.groupOutsider,
          key: PARTICIPANT,
          refs: { participantId: PARTICIPANT, userId: OUTSIDER },
          executorIds: [ORGANIZER_A, ORGANIZER_B],
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
    expect(tasks.received[0]?.input).not.toHaveProperty('quiet');
  });

  it('отказ модуля задач → ошибка реакции и запись в лог', async () => {
    tasks.answer(OpenTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(await er().handle(joined()), 'SERVER_INTERNAL');

    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'openOutsiderTasks',
      }),
    );
  });

  it('повтор outsiderJoined с новым eventId — та же задача, событий нет', async () => {
    const reaction = er();
    await expect(
      expectIdempotentReaction({
        event: joined(),
        deliver: (event) => reaction.handle(event),
        published: env.ctx.published,
        state: () => [...opened],
      }),
    ).resolves.toBeUndefined();
  });
});
