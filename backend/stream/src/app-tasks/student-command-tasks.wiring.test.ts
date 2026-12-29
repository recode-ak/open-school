import { beforeEach, describe, expect, it } from 'bun:test';
import type { StudentState } from '@o-scl/domain/stream';
import {
  FinishPolisStepsJobDef,
  InactivitySweepJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors, type DomainError, type Result } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GroupParticipantId } from '../group-participant/group-participant-id';
import { C1, F1, H1, H2, PROGRAM } from '../polis/study-program.fixture';
import { FinishPolisStepsJob } from '../student/job/finish-polis-steps.job';
import { InactivitySweepJob } from '../student/job/inactivity-sweep.job';
import { ApproveEnrollmentRequestUc } from '../student/uc/approve-enrollment-request.uc';
import { CompleteStepUc } from '../student/uc/complete-step.uc';
import { CompleteStudentUc } from '../student/uc/complete-student.uc';
import { ContinueSessionUc } from '../student/uc/continue-session.uc';
import { DeclineEnrollmentRequestUc } from '../student/uc/decline-enrollment-request.uc';
import { DeclineReturnRequestUc } from '../student/uc/decline-return-request.uc';
import { DropStudentUc } from '../student/uc/drop-student.uc';
import { EnrollStudentUc } from '../student/uc/enroll-student.uc';
import { KeepStudentUc } from '../student/uc/keep-student.uc';
import { ReinstateStudentUc } from '../student/uc/reinstate-student.uc';
import { RequestReturnUc } from '../student/uc/request-return.uc';
import { ReturnSessionUc } from '../student/uc/return-session.uc';
import { StartSessionUc } from '../student/uc/start-session.uc';
import {
  closedSession,
  DAY,
  done,
  issued,
  MENTOR_ID,
  MINUTE,
  makeEnv,
  mentor,
  openSession,
  owner,
  REQ,
  SCHOOL,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
  withStep,
} from '../student/uc/student-uc.fixture';
import { TakePauseUc } from '../student/uc/take-pause.uc';

// Дела студента и ментора в polis: каждая операция пишет их сама. Что ждёт и
// чьё решение каким исходом закрывает — `StudentTasks` (его тест), переходы —
// `StudentAr`; здесь — что операция позвала, в какой очереди и что при отказе.

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const REFUSED = CoreErrors.ACCESS_DENIED.make({
  rule: 'taskWriter',
  denyMessage: 'Нельзя',
});
const AT = T0 + 8 * DAY;
const PARTICIPANT = GroupParticipantId.of(SCHOOL, USER);

let env: ReturnType<typeof makeEnv>;
const own = { streamId: STREAM, studentId: STUDENT };
const M = StreamModuleDef;
const commands = {
  enroll: () =>
    new EnrollStudentUc(env.deps, M).handle({ streamId: STREAM }, owner, REQ),
  approve: () =>
    new ApproveEnrollmentRequestUc(env.deps, M).handle(own, mentor, REQ),
  decline: () =>
    new DeclineEnrollmentRequestUc(env.deps, M).handle(
      { ...own, reason: 'Мест нет' },
      mentor,
      REQ,
    ),
  askReturn: () => new RequestReturnUc(env.deps, M).handle(own, owner, REQ),
  declineReturn: () =>
    new DeclineReturnRequestUc(env.deps, M).handle(
      { ...own, reason: 'Мест нет' },
      mentor,
      REQ,
    ),
  reinstate: () => new ReinstateStudentUc(env.deps, M).handle(own, mentor, REQ),
  drop: () => new DropStudentUc(env.deps, M).handle(own, owner, REQ),
  outcome: () =>
    new CompleteStudentUc(env.deps, M).handle(
      { ...own, outcome: 'advanced' },
      mentor,
      REQ,
    ),
  pause: () =>
    new TakePauseUc(env.deps, M).handle({ ...own, term: '7d' }, owner, REQ),
  keep: () => new KeepStudentUc(env.deps, M).handle(own, mentor, REQ),
  start: () => new StartSessionUc(env.deps, M).handle(own, owner, REQ),
  proceed: () => new ContinueSessionUc(env.deps, M).handle(own, owner, REQ),
  back: () => new ReturnSessionUc(env.deps, M).handle(own, owner, REQ),
  step: (stepId: string) =>
    new CompleteStepUc(env.deps, M).handle({ ...own, stepId }, owner, REQ),
};
/** Что операция сделала с делами людей; уроки — `student-study.test.ts`. */
const calls = () =>
  env.polis.projects.received.flatMap(({ def, input }) => {
    const { kind, outcome, quiet } = input as {
      kind?: string;
      outcome?: string;
      quiet?: true;
    };
    if (!kind?.startsWith('stream.')) return [];
    const how = outcome ?? (quiet ? 'тихо' : 'громко');
    return [`${def.name} ${kind.slice('stream.'.length)} ${how}`];
  });
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();

const NOTICES = [
  { kind: 'inactivity_warn_student', sentAt: T0 + 3 * DAY },
  { kind: 'inactivity_warn_mentor', sentAt: T0 + 7 * DAY },
] as const;
const idle = (extra: Partial<StudentState> = {}) =>
  withStep({ activeSince: T0, notices: [...NOTICES], ...extra });
const LAPSED = closedSession(AT - 60 * MINUTE, AT - 30 * MINUTE, 'timeout', {
  lastActionAt: AT - 60 * MINUTE,
});
const PASSED = [done(STEP_1), done(STEP_2)];
const asked = () =>
  studentState('abandoned', {
    abandonDetails: { who: 'self', cause: 'voluntary' },
    returnRequest: { at: T0 + DAY, leftAt: T0 },
  });
const gone = () =>
  studentState('abandoned', {
    abandonDetails: { who: 'platform', cause: 'inactivity' },
  });
const STALLED_BY_SELF = [
  'closeAppTask studyStalled done',
  'closeAppTask studentIdle cancelled',
];

beforeEach(() => {
  env = makeEnv(AT);
  env.polis.organizers = [MENTOR_ID];
  env.seedStreams(streamOf('active'));
});

describe('команды без «начато»: сначала polis, потом запись школы', () => {
  type Case = readonly [
    keyof typeof commands,
    StudentState | undefined,
    readonly string[],
  ];
  const cases: readonly Case[] = [
    [
      'enroll',
      undefined,
      [
        'closeAppTask completable cancelled',
        'openAppTask enrollmentRequest громко',
      ],
    ],
    [
      'decline',
      studentState('requested'),
      ['closeAppTask enrollmentRequest done'],
    ],
    [
      'askReturn',
      gone(),
      [
        'closeAppTask completable cancelled',
        'openAppTask returnRequest громко',
      ],
    ],
    ['declineReturn', asked(), ['closeAppTask returnRequest done']],
    ['pause', idle(), STALLED_BY_SELF],
    ['keep', idle(), ['closeAppTask studentIdle done']],
    ['start', idle(), STALLED_BY_SELF],
    [
      'proceed',
      idle({ studySessions: [openSession(AT - MINUTE)] }),
      STALLED_BY_SELF,
    ],
    ['back', idle({ studySessions: [LAPSED] }), STALLED_BY_SELF],
  ];
  const run = (
    name: keyof typeof commands,
  ): Promise<Result<unknown, DomainError>> => commands[name](STEP_1);

  it.each(cases)('%s', async (name, student, expected) => {
    if (student) env.seedStudents(student);

    expectOk(await run(name));

    expect(calls()).toEqual([...expected]);
    expect(env.deps.taskTurns.taken[0]).toBe('tasks');
  });

  it.each(cases)(
    '%s: polis молчит — «недоступно», ничего не записано',
    async (name, student) => {
      if (student) env.seedStudents(student);
      env.polis.refuse('closeAppTask', SILENT);
      env.polis.refuse('openAppTask', SILENT);

      expectErr(await run(name), 'SERVICE_UNAVAILABLE');
      expect(env.students.saved).toEqual([]);
    },
  );

  it.each(cases)(
    '%s: polis отказал — в журнале ошибка, школа записала своё',
    async (name, student) => {
      if (student) env.seedStudents(student);
      env.polis.refuse('closeAppTask', REFUSED);
      env.polis.refuse('openAppTask', REFUSED);

      expectOk(await run(name));
      expect(env.students.saved).not.toEqual([]);
      expect(env.ctx.logs.some(({ level }) => level === 'error')).toBeTrue();
    },
  );

  it('дел нет — polis не звали: молчит он или нет, учиться можно', async () => {
    env.seedStudents(withStep({ activeSince: AT - 60_000 }));
    env.polis.refuse('closeAppTask', SILENT);

    expectOk(await commands.start());
    expect(calls()).toEqual([]);
  });
});

describe('действия с «начато»: дела — теми же шагами, после учёбы', () => {
  const seed = (student: StudentState) => {
    env.seedStreams(streamOf('active', { contentSnapshot: PROGRAM }));
    env.seedStudents(student);
  };
  const lastStep = () =>
    withStep({
      studySessions: [openSession(AT - MINUTE)],
      currentStepId: C1,
      steps: [...[H1, H2, F1].map((stepId) => done(stepId)), issued(C1)],
    });

  it('последний шаг программы — ментору «Поставить итог»', async () => {
    seed(lastStep());

    expectOk(await commands.step(C1));

    expect(calls()).toEqual(['openAppTask outcomeDue громко']);
    expect(env.deps.taskTurns.taken).toEqual(['tasks', 'study.lesson']);
  });

  it.each([
    ['approve', studentState('requested'), ['enrollmentRequest done']],
    ['reinstate', asked(), ['returnRequest done']],
    ['reinstate', gone(), ['completable cancelled']],
    ['drop', idle(), ['studyStalled done', 'studentIdle cancelled']],
    ['outcome', idle(), ['studyStalled cancelled', 'studentIdle done']],
  ] as const)('%s', async (name, student, closed) => {
    env.seedStudents(student);

    const res: Result<unknown, DomainError> = await commands[name]();
    expectOk(res);

    expect(calls()).toEqual(closed.map((it) => `closeAppTask ${it}`));
  });

  it('итог поставлен — «Поставить итог» решено; вернули прошедшего программу — снова, тихо', async () => {
    env.seedStudents(withStep({ steps: PASSED }));
    expectOk(await commands.outcome());
    expect(calls()).toEqual(['closeAppTask outcomeDue done']);

    env = makeEnv(AT);
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('abandoned', { ...asked(), steps: PASSED }));
    expectOk(await commands.reinstate());
    expect(calls()).toEqual([
      'closeAppTask returnRequest done',
      'openAppTask outcomeDue тихо',
    ]);
  });

  it('участник группы без основания зачислен — дело о нём снято', async () => {
    env.participants.seed({
      uuid: PARTICIPANT,
      userId: USER,
      outsider: { since: T0 },
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
    env.seedStudents(studentState('requested'));

    expectOk(await commands.approve());

    expect(calls()).toEqual([
      'closeAppTask enrollmentRequest done',
      'closeAppTask groupOutsider cancelled',
    ]);
  });

  const finish = async () => {
    env.ctx.setNow(env.ctx.app.clock() + 60_000);
    const job = new FinishPolisStepsJob(env.deps, M);
    return expectOk(await job.handle(Trace.forJob(FinishPolisStepsJobDef)));
  };

  it('polis замолчал на деле — действие состоялось, доводит разбор под той же очередью', async () => {
    env.seedStudents(idle());
    env.polis.refuseOnce('closeAppTask', SILENT);

    expectErr(await commands.drop(), 'STUDENT_POLIS_SILENT');
    expect(stored()).toMatchObject({
      status: 'active',
      begun: { action: 'drop' },
    });

    env.deps.taskTurns.taken.length = 0;
    await finish();
    expect(stored().status).toBe('abandoned');
    expect(env.deps.taskTurns.taken).toEqual(['tasks', 'study.lesson']);
    expect(calls().slice(-2)).toEqual(STALLED_BY_SELF);
  });

  it('polis отказал закрыть дело — действие доведено, остальные дела закрыты', async () => {
    env.seedStudents(idle());
    env.polis.refuseOnce('closeAppTask', REFUSED);

    expectOk(await commands.drop());

    expect(stored().status).toBe('abandoned');
    expect(calls()).toEqual(STALLED_BY_SELF);
    expect(env.ctx.logs).toMatchObject([
      { level: 'error', message: expect.stringContaining('дело') },
    ]);
  });
});

describe('обход простоя: дело — до записи школы', () => {
  const sweep = async () => {
    const job = new InactivitySweepJob(env.deps, M);
    return expectOk(await job.handle(Trace.forJob(InactivitySweepJobDef)));
  };
  it('простой — студенту и ментору, со своей отметки', async () => {
    env.seedStudents(withStep({ activeSince: T0 }));

    await sweep();

    expect(calls()).toEqual([
      'openAppTask studyStalled громко',
      'openAppTask studentIdle громко',
    ]);
    const [{ sentAt } = { sentAt: 0 }] = stored().notices ?? [];
    const [task] = env.polis.study.tasks('stream.studyStalled');
    expect(task).toMatchObject({ since: sentAt, personIds: [USER] });
  });

  it.each([
    ['молчит', SILENT, 0],
    ['отказал', REFUSED, 1],
  ] as readonly (readonly [string, DomainError, number])[])(
    'polis %s — отметка: %#',
    async (_, error, saved) => {
      env.seedStudents(withStep({ activeSince: T0 }));
      env.polis.refuse('openAppTask', error);

      await sweep();

      expect(env.students.saved).toHaveLength(saved);
    },
  );

  it('очередь дел — на одну запись, а не на весь обход', async () => {
    const other = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    env.seedStudents(
      withStep({ activeSince: T0 }),
      withStep({ uuid: other, activeSince: T0 }),
    );

    await sweep();

    expect(env.deps.taskTurns.taken).toEqual(['tasks', 'tasks']);
  });
});
