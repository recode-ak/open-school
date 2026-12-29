import { beforeEach, describe, expect, it } from 'bun:test';
import {
  type AppTaskCall,
  AppTasksFake,
  TaskTurnsFake,
} from '@o-scl/domain/projects/testing';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import { SCHOOL_POLIS } from '../../stream/uc/stream-uc.fixture';
import {
  LISTED,
  makeEnv,
  OTHER_PARTICIPANT,
  OTHER_USER,
  PARTICIPANT,
  participantState,
  T0,
  USER,
  withSchool,
} from '../group-participant-uc.fixture';
import { SyncOrganizerTasksJob } from './sync-organizer-tasks.job';

// Сверка дел организаторов: задание собирает участников и отдаёт полный список
// каждого вида. Кого ждут — `GroupParticipantTasks`, порядок шагов и журнал —
// `AppTaskSyncer` (их тесты).

const ORGANIZERS = [
  '31313131-3131-4313-8313-313131313131',
  '41414141-4141-4414-8414-414141414141',
];
const REQUESTED_AT = T0 - 3 * 86_400_000;
const { groupJoinRequest, groupOutsider } = STREAM_TASK_KINDS;

let env: ReturnType<typeof makeEnv>;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;

beforeEach(() => {
  env = makeEnv();
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
});

const run = async () =>
  expectOk(
    await new SyncOrganizerTasksJob(
      {
        ...withSchool(env, { organizerIds: () => ORGANIZERS }),
        facades: new ModuleFacades([polis.facade]),
        taskTurns,
      },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncOrganizerTasksJobDef)),
  );
const synced = (kind: string, ...items: object[]): AppTaskCall => [
  'syncAppTasks',
  { kind, items },
];
const row = (participantId: string, userId: string) => ({
  ...{ key: participantId, refs: { participantId, userId } },
  ...{ personIds: ORGANIZERS, polisId: SCHOOL_POLIS },
});

describe('SyncOrganizerTasksJob', () => {
  it('ждущая заявка и участник без основания — громкий список каждого вида, под одной очередью', async () => {
    env.participants.seed(
      participantState({
        request: { status: 'pending', requestedAt: REQUESTED_AT },
      }),
      participantState({
        uuid: OTHER_PARTICIPANT,
        userId: OTHER_USER,
        outsider: LISTED,
      }),
    );

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(polis.written).toEqual([
      synced(groupJoinRequest, {
        ...row(PARTICIPANT, USER),
        text: 'Разобрать заявку в группу студентов',
        since: REQUESTED_AT,
      }),
      synced(groupOutsider, {
        ...row(OTHER_PARTICIPANT, OTHER_USER),
        text: 'Решить, оставить ли участника в группе студентов',
        since: T0,
      }),
    ]);
    expect(taskTurns.taken).toEqual(['tasks']);
  });

  it('подал заявку и вошёл без решения — по одному делу каждого вида', async () => {
    env.participants.seed(
      participantState({
        request: { status: 'pending', requestedAt: REQUESTED_AT },
        outsider: LISTED,
      }),
    );

    await run();

    expect(polis.opened().map(({ kind, key }) => [kind, key])).toEqual([
      [groupJoinRequest, PARTICIPANT],
      [groupOutsider, PARTICIPANT],
    ]);
  });

  it('ждать перестали — лишнее дело снято', async () => {
    polis.seed({
      kind: groupOutsider,
      key: PARTICIPANT,
      personIds: ORGANIZERS,
    });

    await run();

    expect(polis.opened()).toEqual([]);
  });

  it('список собран под очередью: решённое между сбором и ответом не вернётся', async () => {
    const { participants } = env;
    const read = participants.findPendingRequests.bind(participants);
    let isHeld = false;
    participants.findPendingRequests = async () => {
      // Фейк очередей бросает, если имя занято
      await taskTurns
        .run('tasks', async () => {})
        .catch(() => {
          isHeld = true;
        });
      return read();
    };

    await run();

    expect(isHeld).toBe(true);
  });

  it('polis отказал по одному виду — другой сверен', async () => {
    env.participants.seed(participantState({ outsider: LISTED }));
    polis.refuse(CoreErrors.SERVER_INTERNAL.make(), groupJoinRequest);

    expect(await run()).toEqual({ processed: 1, failed: 1 });

    expect(polis.opened().map(({ kind }) => kind)).toEqual([groupOutsider]);
  });
});
