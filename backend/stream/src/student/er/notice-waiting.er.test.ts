import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  type StudentState,
} from '@o-scl/domain/stream';
import { TaskEvents } from '@o-scl/domain/task/contract';
import { expectOk, TEST_NOW } from 'dmg-core/testing';
import {
  DAY,
  done,
  makeEnv,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  USER,
} from '../uc/student-uc.fixture';
import { NoticeWaitingEr } from './notice-waiting.er';

// Весть ждущему (п2 Ф2, SC-4, К-10): на `task.task.reminded` дел потоков
// «заявка в поток», «просится обратно», «пора поставить итог» реакция
// перечитывает запись; ждёт ли она и сколько — `StudentAr.noticeWait`
// (ветки — тест домена). Здесь — проводка: вид дела, запись из refs,
// «ждёт итога» по снимку потока, запись и событие; чужие виды не трогаются.

let env: ReturnType<typeof makeEnv>;

beforeEach(() => {
  env = makeEnv(TEST_NOW);
  env.seedStreams(streamOf('active'));
});

const er = () => new NoticeWaitingEr(env.deps, StreamModuleDef);

const reminded = (kind: string, first = true) =>
  ({
    ...TaskEvents.reminded.make({
      kind,
      key: STUDENT,
      refs: { studentId: STUDENT, userId: USER, streamId: STREAM },
      executorId: crypto.randomUUID(),
      first,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: crypto.randomUUID(),
    cause: { kind: 'job', job: 'remindTasks', runId: 'run-1' },
    correlationId: 'c-1',
  }) as const;

const noticed = () =>
  env.ctx.published
    .filter((e) => e.name === 'stream.student.waitNoticed')
    .map((e) => e.payload);

const seed = (status: StudentState['status'], extra: Partial<StudentState>) =>
  env.seedStudents(studentState(status, extra));

describe('NoticeWaitingEr', () => {
  it('заявка в поток ждёт, первое напоминание — waitNoticed first, запись сохранена', async () => {
    seed('requested', { enrolledAt: TEST_NOW - 4 * DAY });

    expectOk(await er().handle(reminded(STREAM_TASK_KINDS.enrollmentRequest)));

    expect(noticed()).toEqual([
      {
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
        what: 'enrollment',
        first: true,
        days: 4,
      },
    ]);
    expect(env.students.saved.map((s) => s.uuid)).toEqual([STUDENT]);
  });

  it('просьба вернуться, повтор — waitNoticed «return», first: false', async () => {
    seed('abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
      returnRequest: { at: TEST_NOW - 10 * DAY, leftAt: TEST_NOW - 20 * DAY },
    });

    expectOk(
      await er().handle(reminded(STREAM_TASK_KINDS.returnRequest, false)),
    );

    expect(noticed()).toEqual([
      expect.objectContaining({ what: 'return', first: false, days: 10 }),
    ]);
  });

  it('итог: программа пройдена по снимку потока — waitNoticed «outcome» от конца программы', async () => {
    seed('active', {
      currentStepId: STEP_2,
      steps: [
        done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 8 * DAY),
        done(STEP_2, TEST_NOW - 8 * DAY, TEST_NOW - 3 * DAY),
      ],
    });

    expectOk(await er().handle(reminded(STREAM_TASK_KINDS.outcomeDue)));

    expect(noticed()).toEqual([
      expect.objectContaining({ what: 'outcome', first: true, days: 3 }),
    ]);
  });

  it('итог: потока нет — «ждёт итога» не известно, вести нет', async () => {
    env = makeEnv(TEST_NOW);
    seed('active', {
      steps: [done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 3 * DAY)],
    });

    expectOk(await er().handle(reminded(STREAM_TASK_KINDS.outcomeDue)));

    expect(noticed()).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });

  it('дело решено до реакции (заявка принята) — ни записи, ни события', async () => {
    seed('active', { steps: [done(STEP_1)] });

    expectOk(await er().handle(reminded(STREAM_TASK_KINDS.enrollmentRequest)));

    expect(noticed()).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });

  it('записи нет — ok, ничего', async () => {
    expectOk(await er().handle(reminded(STREAM_TASK_KINDS.returnRequest)));

    expect(noticed()).toEqual([]);
  });

  it.each([
    STREAM_TASK_KINDS.groupJoinRequest,
    STREAM_TASK_KINDS.startDue,
    'peer-review.mentorReview',
  ])('дело вида %s — не весть ждущему: ничего', async (kind) => {
    seed('requested', { enrolledAt: TEST_NOW - 4 * DAY });

    expectOk(await er().handle(reminded(kind)));

    expect(noticed()).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });
});
