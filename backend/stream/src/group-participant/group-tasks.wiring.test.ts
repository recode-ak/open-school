import { beforeEach, describe, expect, it } from 'bun:test';
import {
  type AppTaskCall,
  AppTasksFake,
  TaskTurnsFake,
} from '@o-scl/domain/projects/testing';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { DomainError, Result } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { SCHOOL_POLIS } from '../stream/uc/stream-uc.fixture';
import type { StreamDeps } from '../stream.module';
import { studentState } from '../student/uc/student-uc.fixture';
import {
  KEPT,
  LISTED,
  makeEnv,
  organizer,
  PARTICIPANT,
  PENDING,
  participantState,
  REQ,
  system,
  T0,
  USER,
  withSchool,
} from './group-participant-uc.fixture';
import { AcceptGroupJoinUc } from './uc/accept-group-join.uc';
import { AcceptOutsiderLeaveUc } from './uc/accept-outsider-leave.uc';
import { ApproveJoinRequestUc } from './uc/approve-join-request.uc';
import { DeclineJoinRequestUc } from './uc/decline-join-request.uc';
import { ExcludeOutsiderUc } from './uc/exclude-outsider.uc';
import { KeepOutsiderUc } from './uc/keep-outsider.uc';
import { RequestGroupJoinUc } from './uc/request-group-join.uc';

// Дела организаторов в polis: каждая команда группы пишет туда сама. Кого ждут —
// `GroupParticipantTasks`, переходы — `GroupParticipantAr`, отказы — `FactTasks`
// и `AppTaskCloser` (их тесты); здесь — что операция позвала и в каком порядке.

const ORGANIZERS = ['31313131-3131-4313-8313-313131313131'];
const JOIN = 'stream.groupJoinRequest';
const OUTSIDER = 'stream.groupOutsider';
const AT = T0 + 60_000;

let env: ReturnType<typeof makeEnv>;
let polis: AppTasksFake;
let taskTurns: TaskTurnsFake;

beforeEach(() => {
  env = makeEnv();
  env.ctx.setNow(AT);
  env.seedStudents();
  polis = new AppTasksFake();
  taskTurns = new TaskTurnsFake();
});

const deps = (): StreamDeps => ({
  ...withSchool(env, { organizerIds: () => ORGANIZERS }),
  facades: new ModuleFacades([polis.facade]),
  taskTurns,
});
const decided = { participantId: PARTICIPANT };
const person = { userId: USER };
const approve = () =>
  new ApproveJoinRequestUc(deps(), StreamModuleDef).handle(
    decided,
    organizer,
    REQ,
  );
const decline = () =>
  new DeclineJoinRequestUc(deps(), StreamModuleDef).handle(
    decided,
    organizer,
    REQ,
  );
const exclude = () =>
  new ExcludeOutsiderUc(deps(), StreamModuleDef).handle(
    decided,
    organizer,
    REQ,
  );
const keep = () =>
  new KeepOutsiderUc(deps(), StreamModuleDef).handle(decided, organizer, REQ);
const request = () =>
  new RequestGroupJoinUc(deps(), StreamModuleDef).handle(person, system, REQ);
const join = () =>
  new AcceptGroupJoinUc(deps(), StreamModuleDef).handle(person, system, REQ);
const leave = () =>
  new AcceptOutsiderLeaveUc(deps(), StreamModuleDef).handle(
    person,
    system,
    REQ,
  );

const closed = (kind: string, outcome: string): AppTaskCall => [
  'closeAppTask',
  { kind, key: PARTICIPANT, outcome },
];
const opened = (kind: string, text: string): AppTaskCall => [
  'openAppTask',
  {
    ...{ kind, key: PARTICIPANT, text, since: AT },
    refs: { participantId: PARTICIPANT, userId: USER },
    ...{ personIds: ORGANIZERS, polisId: SCHOOL_POLIS },
  },
];
const silence = () => polis.silence();
const warnings = () => env.ctx.logs.filter(({ level }) => level === 'warn');

describe('решение организатора закрывает дело — «решено»', () => {
  const DECISIONS = [
    ['approveJoinRequest', approve, { request: PENDING }, JOIN],
    ['declineJoinRequest', decline, { request: PENDING }, JOIN],
    ['excludeOutsider', exclude, { outsider: LISTED }, OUTSIDER],
    ['keepOutsider', keep, { outsider: LISTED }, OUTSIDER],
  ] as const;

  it.each(DECISIONS)(
    '%s: одно дело, под очередью `tasks`',
    async (_, run, state, kind) => {
      env.participants.seed(participantState(state));

      expectOk(await run());

      expect(polis.written).toEqual([closed(kind, 'done')]);
      expect(taskTurns.taken).toEqual(['tasks']);
    },
  );

  it.each(DECISIONS)(
    '%s: polis молчит — отказ, у школы ничего не записано',
    async (_, run, state) => {
      env.participants.seed(participantState(state));
      silence();

      const res: Result<unknown, DomainError> = await run();
      expectErr(res, 'SERVICE_UNAVAILABLE');

      expect(env.participants.saved).toEqual([]);
    },
  );

  it('одобрена заявка того, кто уже вошёл без основания, — закрыты оба дела', async () => {
    env.participants.seed(
      participantState({ request: PENDING, outsider: LISTED }),
    );

    expectOk(await approve());

    expect(polis.written).toEqual([
      closed(JOIN, 'done'),
      closed(OUTSIDER, 'done'),
    ]);
  });
});

describe('факт из Telegram: дело вслед за записью', () => {
  it('заявка без основания — дело организаторам с мига заявки', async () => {
    expectOk(await request());

    expect(polis.written).toEqual([
      opened(JOIN, 'Разобрать заявку в группу студентов'),
    ]);
    expect(taskTurns.taken).toEqual(['tasks']);
  });

  it('вход без основания — дело организаторам с мига входа', async () => {
    expectOk(await join());

    expect(polis.written).toEqual([
      opened(OUTSIDER, 'Решить, оставить ли участника в группе студентов'),
    ]);
    expect(taskTurns.taken).toEqual(['tasks']);
  });

  it('основание появилось: повторная заявка снимает своё дело, повторный вход polis не зовёт', async () => {
    env.participants.seed(participantState({ request: PENDING }));
    env.seedStudents(studentState('active'));
    expectOk(await request());

    env.participants.seed(participantState({ outsider: LISTED }));
    expectOk(await join());

    // Основание у вошедшего было уже до сигнала: его дело снимает не он, а сверка
    expect(polis.written).toEqual([closed(JOIN, 'cancelled')]);
  });

  it.each([
    ['requestGroupJoin', request],
    ['acceptGroupJoin', join],
  ])('%s: сигнал повторился — polis второй раз не спрошен', async (_, run) => {
    expectOk(await run());
    expectOk(await run());

    expect(polis.written).toHaveLength(1);
  });

  it('вышел — дело снято; об оставленном polis не спрошен', async () => {
    env.participants.seed(participantState({ outsider: LISTED }));
    expectOk(await leave());
    expect(polis.written).toEqual([closed(OUTSIDER, 'cancelled')]);
    expect(taskTurns.taken).toEqual(['tasks']);

    env.participants.seed(participantState({ outsider: KEPT }));
    expectOk(await leave());
    expect(polis.written).toHaveLength(1);
  });

  it.each([
    ['requestGroupJoin', request, {}],
    ['acceptGroupJoin', join, {}],
    ['acceptOutsiderLeave', leave, { outsider: LISTED }],
  ])(
    '%s: polis молчит — факт записан, в журнале строка',
    async (_, run, state) => {
      env.participants.seed(participantState(state));
      silence();

      expectOk(await run());

      expect(env.participants.saved).toHaveLength(1);
      expect(warnings()).toHaveLength(1);
    },
  );
});
