import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  type StudentState,
} from '@o-scl/domain/stream';
import { expectOk, TEST_NOW } from 'dmg-core/testing';
import { ListCaseWaitersUc } from './list-case-waiters.uc';
import {
  DAY,
  done,
  makeEnv,
  REQ,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  system,
  USER,
} from './student-uc.fixture';

// Получатели вести ждущему (SC-4): на напоминание ментору о задаче записи —
// человек записи, если она ещё ждёт (`StudentAr.waitDays`, ветки — тест
// домена). Здесь — проводка: вид задачи, запись из refs, «ждёт итога» по
// снимку потока; ничего не пишется (ревью Ф2, V1/V8 — гонка записи с
// обходом той же минуты).

let env: ReturnType<typeof makeEnv>;

beforeEach(() => {
  env = makeEnv(TEST_NOW);
  env.seedStreams(streamOf('active'));
});

const ask = async (kind: string, refs: Record<string, string> = REFS) =>
  expectOk(
    await new ListCaseWaitersUc(env.deps, StreamModuleDef).handle(
      { kind, refs },
      system,
      REQ,
    ),
  );

const REFS = { studentId: STUDENT, userId: USER, streamId: STREAM };

const seed = (status: StudentState['status'], extra: Partial<StudentState>) =>
  env.seedStudents(studentState(status, extra));

describe('ListCaseWaitersUc', () => {
  it('заявка в поток ждёт — человек записи; запись не пишется', async () => {
    seed('requested', { enrolledAt: TEST_NOW - 4 * DAY });

    expect(await ask(STREAM_TASK_KINDS.enrollmentRequest)).toEqual([
      { userId: USER },
    ]);
    expect(env.students.saved).toEqual([]);
  });

  it('просьба вернуться ждёт — человек записи', async () => {
    seed('abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
      returnRequest: { at: TEST_NOW - 10 * DAY, leftAt: TEST_NOW - 20 * DAY },
    });

    expect(await ask(STREAM_TASK_KINDS.returnRequest)).toEqual([
      { userId: USER },
    ]);
  });

  it('итог: программа пройдена по снимку потока — человек записи', async () => {
    seed('active', {
      currentStepId: STEP_2,
      steps: [
        done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 8 * DAY),
        done(STEP_2, TEST_NOW - 8 * DAY, TEST_NOW - 3 * DAY),
      ],
    });

    expect(await ask(STREAM_TASK_KINDS.outcomeDue)).toEqual([{ userId: USER }]);
  });

  it('итог: потока нет — «ждёт итога» не известно, никому', async () => {
    env = makeEnv(TEST_NOW);
    seed('active', {
      steps: [done(STEP_1, TEST_NOW - 9 * DAY, TEST_NOW - 3 * DAY)],
    });

    expect(await ask(STREAM_TASK_KINDS.outcomeDue)).toEqual([]);
  });

  it('заявку уже приняли — никому', async () => {
    seed('active', { steps: [done(STEP_1, TEST_NOW - DAY, TEST_NOW)] });

    expect(await ask(STREAM_TASK_KINDS.enrollmentRequest)).toEqual([]);
  });

  it('чужой вид задачи (студенту «Учёба стоит», отзывы) — никому, запись не читается', async () => {
    seed('requested', { enrolledAt: TEST_NOW - 4 * DAY });

    expect(await ask(STREAM_TASK_KINDS.studyStalled)).toEqual([]);
    expect(await ask('peer-review.mentorReview')).toEqual([]);
  });

  it('записи нет или в refs нет studentId — никому', async () => {
    expect(await ask(STREAM_TASK_KINDS.enrollmentRequest)).toEqual([]);
    expect(
      await ask(STREAM_TASK_KINDS.enrollmentRequest, { userId: USER }),
    ).toEqual([]);
  });
});
