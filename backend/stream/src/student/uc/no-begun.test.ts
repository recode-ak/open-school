import { describe, expect, it } from 'bun:test';
import type { StudentState } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller, Result } from 'dmg-core';
import { expectErr } from 'dmg-core/testing';
import { organizer } from '../../stream/uc/stream-uc.fixture';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { AcceptGroupLeaveUc } from './accept-group-leave.uc';
import { ApproveEnrollmentRequestUc } from './approve-enrollment-request.uc';
import { CompleteStepUc } from './complete-step.uc';
import { CompleteStudentUc } from './complete-student.uc';
import { ContinueSessionUc } from './continue-session.uc';
import { DeclineEnrollmentRequestUc } from './decline-enrollment-request.uc';
import { DeclineReturnRequestUc } from './decline-return-request.uc';
import { DismissAlumniUc } from './dismiss-alumni.uc';
import { DropStudentUc } from './drop-student.uc';
import { EndSessionUc } from './end-session.uc';
import { EnrollStudentUc } from './enroll-student.uc';
import { KeepAlumniUc } from './keep-alumni.uc';
import { KeepStudentUc } from './keep-student.uc';
import { ReinstateStudentUc } from './reinstate-student.uc';
import { RequestReturnUc } from './request-return.uc';
import { ReturnSessionUc } from './return-session.uc';
import { SetNextPreferenceUc } from './set-next-preference.uc';
import { StartSessionUc } from './start-session.uc';
import {
  BEGUN,
  inSession,
  makeEnv,
  mentor,
  OTHER_STREAM,
  owner,
  REQ,
  STEP_1,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  system,
  USER,
  withStep,
} from './student-uc.fixture';
import { TakePauseUc } from './take-pause.uc';

// Пока polis не подтвердил прежнее действие, запись не меняет ни одна
// операция: вторая перемена легла бы на половину, которой ещё нет.

const own = { streamId: STREAM, studentId: STUDENT };
const ago = <S extends object>(state: S) => ({ ...state, begun: BEGUN });
const graduate = () =>
  studentState('advanced', {
    completedAt: 1,
    completionDetails: { nextPreference: 'undecided' },
  });

type Op = {
  handle(
    input: never,
    caller: never,
    request: never,
  ): Promise<Result<unknown, { code: string }>>;
};
type Case = readonly [
  new (deps: StreamDeps, module: typeof StreamModuleDef) => Op,
  object,
  Caller<StreamUser>,
  StudentState,
];
const cases: Case[] = [
  [StartSessionUc, own, owner, withStep()],
  [ReturnSessionUc, own, owner, withStep()],
  [ContinueSessionUc, own, owner, inSession()],
  [EndSessionUc, own, owner, inSession()],
  [CompleteStepUc, { ...own, stepId: STEP_1 }, owner, inSession()],
  [KeepStudentUc, own, mentor, withStep()],
  [TakePauseUc, { ...own, term: '1w' }, owner, withStep()],
  [RequestReturnUc, own, owner, studentState('abandoned')],
  [
    DeclineReturnRequestUc,
    { ...own, reason: 'Нет мест' },
    mentor,
    studentState('abandoned', { returnRequest: { at: 2, leftAt: 1 } }),
  ],
  [
    DeclineEnrollmentRequestUc,
    { ...own, reason: 'Нет мест' },
    mentor,
    studentState('requested'),
  ],
  [
    SetNextPreferenceUc,
    { streamId: STREAM, preference: 'wants_next' },
    owner,
    graduate(),
  ],
  [KeepAlumniUc, { userIds: [USER] }, organizer, graduate()],
  [DismissAlumniUc, { userIds: [USER] }, organizer, graduate()],
  [AcceptGroupLeaveUc, { userId: USER }, system, withStep()],
  [EnrollStudentUc, { streamId: STREAM }, owner, studentState('abandoned')],
  [ApproveEnrollmentRequestUc, own, mentor, studentState('requested')],
  [ReinstateStudentUc, own, mentor, studentState('abandoned')],
  [DropStudentUc, own, owner, withStep()],
  [CompleteStudentUc, { ...own, outcome: 'advanced' }, mentor, withStep()],
];
const run = (
  env: ReturnType<typeof makeEnv>,
  [Uc, input, caller]: readonly [Case[0], Case[1], Case[2], ...unknown[]],
) =>
  new Uc(env.deps, StreamModuleDef).handle(
    input as never,
    caller as never,
    REQ as never,
  );

describe('пока прежнее действие у polis, запись не меняется', () => {
  it.each(cases.map((it) => [it[0].name, it] as const))(
    '%s — POLIS_PENDING',
    async (name, it) => {
      const env = makeEnv();
      const isEntry = name === EnrollStudentUc.name;
      env.seedStreams(streamOf(isEntry ? 'enrollment' : 'active'));
      env.seedStudents(ago(it[3]));

      expectErr(await run(env, it), 'STUDENT_POLIS_PENDING');
      expect(env.students.saved).toEqual([]);
      expect(env.polis.written()).toEqual([]);
    },
  );

  it('новая запись ещё не подтверждена — второй раз не записаться', async () => {
    const env = makeEnv();
    env.seedStreams(streamOf('enrollment'));
    env.seedStudents(
      studentState('enrolled', { begun: { ...BEGUN, action: 'enroll' } }),
    );

    expectErr(
      await run(env, [EnrollStudentUc, { streamId: STREAM }, owner]),
      'STUDENT_POLIS_PENDING',
    );
  });

  it('занятие, которое закрыл бы вход, — у начатой записи: не начинается', async () => {
    const env = makeEnv();
    env.seedStreams(
      streamOf('active'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    const uuid = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    env.seedStudents(
      withStep(),
      ago(inSession({ uuid, streamId: OTHER_STREAM })),
    );

    expectErr(
      await run(env, [StartSessionUc, own, owner]),
      'STUDENT_POLIS_PENDING',
    );
  });
});
