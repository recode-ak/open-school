import { beforeEach, describe, expect, it } from 'bun:test';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  BEGUN,
  DAY,
  done,
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  OTHER_STREAM,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
} from '../uc/student-uc.fixture';
import { SyncStudentTasksJob } from './sync-student-tasks.job';

// Сверка дел по записям студентов: задание собирает записи и отдаёт полный
// список каждого вида. Что ждёт — `StudentTasks`, порядок шагов и журнал —
// `AppTaskSyncer` (их тесты).

const KINDS = [
  STREAM_TASK_KINDS.enrollmentRequest,
  STREAM_TASK_KINDS.returnRequest,
  STREAM_TASK_KINDS.studyStalled,
  STREAM_TASK_KINDS.studentIdle,
  STREAM_TASK_KINDS.outcomeDue,
];
const NOTICES = [
  { kind: 'inactivity_warn_student', sentAt: T0 + 3 * DAY },
  { kind: 'inactivity_warn_mentor', sentAt: T0 + 7 * DAY },
] as const;

let env: ReturnType<typeof makeEnv>;
let polis: AppTasksFake;

beforeEach(() => {
  env = makeEnv(T0 + 8 * DAY);
  polis = new AppTasksFake();
  env.seedStreams(
    streamOf('active'),
    streamOf('active', { uuid: OTHER_STREAM, mentorId: OTHER_ID }),
  );
});

const run = async () =>
  expectOk(
    await new SyncStudentTasksJob(
      { ...env.deps, facades: new ModuleFacades([polis.facade]) },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncStudentTasksJobDef)),
  );
const opened = () =>
  polis.opened().map(({ kind, key, personIds }) => [kind, key, ...personIds]);

describe('SyncStudentTasksJob', () => {
  it('заявка, просьба вернуться, простой и итог — каждому своё, под одной очередью', async () => {
    const [requested, asked, passed] = [testUuid(1), testUuid(2), testUuid(3)];
    env.seedStudents(
      studentState('requested', { uuid: requested }),
      studentState('abandoned', {
        uuid: asked,
        returnRequest: { at: T0 + DAY, leftAt: T0 },
      }),
      studentState('active', { notices: [...NOTICES] }),
      studentState('active', {
        uuid: passed,
        steps: [done(STEP_1), done(STEP_2)],
      }),
    );

    expect(await run()).toEqual({ processed: 5, failed: 0 });

    expect(opened()).toEqual([
      [STREAM_TASK_KINDS.enrollmentRequest, requested, MENTOR_ID],
      [STREAM_TASK_KINDS.returnRequest, asked, MENTOR_ID],
      [STREAM_TASK_KINDS.studyStalled, STUDENT, USER],
      [STREAM_TASK_KINDS.studentIdle, STUDENT, MENTOR_ID],
      [STREAM_TASK_KINDS.outcomeDue, passed, MENTOR_ID],
    ]);
    expect(env.deps.taskTurns.taken).toEqual(['tasks']);
  });

  it('ментор и полис — своего потока; потока нет — пропуск', async () => {
    env.seedStudents(
      studentState('requested', { streamId: OTHER_STREAM }),
      studentState('requested', { uuid: testUuid(2), streamId: testUuid(90) }),
    );

    await run();

    const { polisId } = new DerivedPolisIds(env.deps.polis.id, OTHER_STREAM);
    expect(polis.opened()).toMatchObject([
      { key: STUDENT, personIds: [OTHER_ID], polisId },
    ]);
  });

  it('ждать перестали — лишнее дело каждого вида снято', async () => {
    for (const kind of KINDS) {
      polis.seed({ kind, key: STUDENT, personIds: [MENTOR_ID] });
    }

    await run();

    expect(polis.opened()).toEqual([]);
  });

  it('начато действие студента — его дела как лежат, остальные сверены', async () => {
    const [stuck, other] = [testUuid(1), testUuid(2)];
    env.seedStudents(
      studentState('requested', { uuid: stuck, begun: BEGUN }),
      studentState('requested', { uuid: other }),
    );
    const refs = { studentId: stuck, streamId: STREAM };
    const { enrollmentRequest: requested, outcomeDue } = STREAM_TASK_KINDS;
    polis.seed({ kind: outcomeDue, key: stuck, refs, personIds: [MENTOR_ID] });

    expect(await run()).toEqual({ processed: 5, failed: 0 });

    expect(opened()).toEqual([
      [outcomeDue, stuck, MENTOR_ID],
      [requested, other, MENTOR_ID],
    ]);
  });

  it('начато действие потока — дела его студентов как лежат, другой поток сверен', async () => {
    const begun = { ...BEGUN, action: 'complete', by: MENTOR_ID } as const;
    env.seedStreams(
      streamOf('active', { begun }),
      streamOf('active', { uuid: OTHER_STREAM, mentorId: OTHER_ID }),
    );
    const other = testUuid(2);
    env.seedStudents(
      studentState('requested'),
      studentState('requested', { uuid: other, streamId: OTHER_STREAM }),
    );

    await run();

    expect(opened()).toEqual([
      [STREAM_TASK_KINDS.enrollmentRequest, other, OTHER_ID],
    ]);
  });

  it('polis молчит — все виды сорваны, повторит следующий прогон', async () => {
    polis.refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }));

    expect(await run()).toEqual({ processed: 0, failed: KINDS.length });
  });
});
