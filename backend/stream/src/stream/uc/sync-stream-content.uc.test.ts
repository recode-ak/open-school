import { beforeEach, describe, expect, it } from 'bun:test';
import {
  GetModuleSnapshotUcDef,
  ModuleErrors,
} from '@o-scl/domain/course/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { err } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { StudentRepoFake } from '../../student/student.repo.fake';
import {
  MENTOR_ID,
  makeEnv,
  mentor,
  otherMentor,
  REQ,
  SA,
  SB,
  SC,
  SN,
  STREAM,
  STUDENT_1,
  STUDENT_2,
  serveByStream,
  snap,
  state,
  T0,
  walking,
} from './stream-uc.fixture';
import { SyncStreamContentUc } from './sync-stream-content.uc';

// F-80. Исходы DCS (таблица Ф1) здесь не повторяются: проверяется
// то, что добавляет UC — загрузка, права, версия, порядок записи, события.

const OLD = snap(SA, SB, SC);
/** Новый шаг в начале: оба студента стоят на SB, SN оказывается позади. */
const WITH_BEHIND = snap(SN, SA, SB, SC);
const MISSING_STREAM = '99999999-9999-4999-8999-999999999999';

let env: ReturnType<typeof makeEnv>;
const uc = (deps = env.deps) => new SyncStreamContentUc(deps, StreamModuleDef);

/** Поток со снимком `OLD` и два идущих студента на шаге SB. */
const arrange = (
  moduleSnapshot: ReturnType<typeof snap>,
  status: Parameters<typeof state>[0] = 'active',
) => {
  env = makeEnv(moduleSnapshot);
  env.streams.seed(state(status, { contentSnapshot: OLD }));
  env.students.seed(walking(STUDENT_1, SB, [SA]), walking(STUDENT_2, SB, [SA]));
  serveByStream(env.students, STUDENT_1, STUDENT_2);
};

const input = { streamId: STREAM, confirmedStudentIds: [STUDENT_1, STUDENT_2] };
const streamSnapshot = () =>
  env.streams.restoredOrThrow(STREAM).view().contentSnapshot;
const lastRecord = () => env.ctx.oplog.records.at(-1);

beforeEach(() => arrange(WITH_BEHIND));

describe('SyncStreamContentUc — применение', () => {
  it('идущий поток: шаг позади зачтён подтверждённым, снимок потока заменён', async () => {
    const out = expectOk(await uc().handle(input, mentor, REQ));

    expect(out.mode).toBe('sync');
    expect(out.credited).toEqual([
      { studentId: STUDENT_1, stepIds: [SN] },
      { studentId: STUDENT_2, stepIds: [SN] },
    ]);
    expect(streamSnapshot()).toEqual(WITH_BEHIND);
    for (const id of [STUDENT_1, STUDENT_2]) {
      expect(env.students.restoredOrThrow(id).hasCompleted(SN)).toBe(true);
    }
  });
});

describe('SyncStreamContentUc — отказы без записи', () => {
  const nothingWritten = () => {
    expect(env.streams.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
    expect(lastRecord()?.writes).toEqual([]);
  };

  // Статусы — `stream-content-sync.dcs.test.ts` (строка 18); здесь проводка отказа.
  it('поток завершён — STREAM_CONTENT_NOT_SYNCABLE', async () => {
    arrange(WITH_BEHIND, 'completed');

    const res = await uc().handle(input, mentor, REQ);

    expectErr(res, 'STREAM_CONTENT_NOT_SYNCABLE');
    nothingWritten();
  });

  it('подтверждение не передано — STREAM_SYNC_NEEDS_CONFIRMATION { affected }', async () => {
    const res = await uc().handle(
      { streamId: STREAM, confirmedStudentIds: [] },
      mentor,
      REQ,
    );

    const error = expectErr(res, 'STREAM_SYNC_NEEDS_CONFIRMATION');
    expect(error.payload.affected).toEqual([STUDENT_1, STUDENT_2]);
    nothingWritten();
  });

  it('действие студента ждёт polis — STREAM_STUDENTS_BEGUN раньше вопроса о подтверждении', async () => {
    const waiting = env.students.restoredOrThrow(STUDENT_1);
    expectOk(waiting.begin('drop', { by: MENTOR_ID }, T0));
    env.students.seed(waiting.snapshot());

    const res = await uc().handle(
      { ...input, confirmedStudentIds: [] },
      mentor,
      REQ,
    );

    expectErr(res, 'STREAM_STUDENTS_BEGUN');
  });

  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const res = await uc().handle(
      { ...input, streamId: MISSING_STREAM },
      mentor,
      REQ,
    );

    const error = expectErr(res, 'STREAM_NOT_FOUND');
    expect(error.payload).toEqual({ streamId: MISSING_STREAM });
    nothingWritten();
  });

  it('Err курсов пробрасывается: MODULE_NOT_FOUND', async () => {
    env.course.answer(
      GetModuleSnapshotUcDef,
      () =>
        err(
          ModuleErrors.NOT_FOUND.make({ moduleId: state('active').moduleId }),
        ) as never,
    );

    const res = await uc().handle(input, mentor, REQ);

    expectErr(res, 'MODULE_NOT_FOUND');
    nothingWritten();
  });
});

describe('SyncStreamContentUc — версия (D-57)', () => {
  it('expectedVersion не совпадает — VERSION_CONFLICT, ничего не записано', async () => {
    const res = await uc().handle(
      { ...input, expectedVersion: 5 },
      mentor,
      REQ,
    );

    expect(expectErr(res, 'VERSION_CONFLICT').payload).toEqual({
      aggregate: 'stream',
      uuid: STREAM,
    });
    expect(env.streams.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });
});

describe('SyncStreamContentUc — права', () => {
  it('чужой ментор — ACCESS_DENIED, ничего не записано', async () => {
    const res = await uc().handle(input, otherMentor, REQ);

    expectErr(res, 'ACCESS_DENIED');
    expect(env.streams.saved).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });
});

describe('SyncStreamContentUc — запись и события', () => {
  it('writes: студенты раньше потока, версии from/to', async () => {
    expectOk(await uc().handle(input, mentor, REQ));

    const writes = lastRecord()?.writes ?? [];
    expect(writes.map((w) => [w.aggregate, w.uuid])).toEqual([
      ['student', STUDENT_1],
      ['student', STUDENT_2],
      ['stream', STREAM],
    ]);
    expect(writes.map((w) => w.from)).toEqual([0, 0, 0]);
    expect(writes.at(-1)?.to).toBe(1);
    expect(writes.slice(0, 2).every((w) => w.to > (w.from ?? 0))).toBe(true);
  });

  it('событие stream.stream.contentSynced со счётчиками шагов, студенческих событий нет', async () => {
    expectOk(await uc().handle(input, mentor, REQ));

    expect(env.ctx.published).toHaveLength(1);
    expect(env.ctx.published[0]).toMatchObject({
      name: 'stream.stream.contentSynced',
      aggregateId: STREAM,
      payload: {
        streamId: STREAM,
        moduleId: state('active').moduleId,
        stepsBefore: 3,
        stepsAfter: 4,
      },
    });
  });

  it('повтор после успеха: credited пуст, поток не записан, события нет', async () => {
    expectOk(await uc().handle(input, mentor, REQ));
    const streamWrites = env.streams.saved.length;
    const studentWrites = env.students.saved.length;
    const published = env.ctx.published.length;

    const again = expectOk(await uc().handle(input, mentor, REQ));

    expect(again.credited).toEqual([]);
    expect(env.streams.saved).toHaveLength(streamWrites);
    expect(env.students.saved).toHaveLength(studentWrites);
    expect(env.ctx.published).toHaveLength(published);
    expect(lastRecord()?.writes).toEqual([]);
  });
});

describe('SyncStreamContentUc — сбой посередине', () => {
  it('сбой записи второго студента: поток со старым снимком; повтор доводит до конца', async () => {
    env.students.failOn(STUDENT_2);

    const failed = await uc().handle(input, mentor, REQ);

    expect(failed.ok).toBe(false);
    expect(env.students.saved.map((s) => s.uuid)).toEqual([STUDENT_1]);
    expect(env.streams.saved).toEqual([]);
    expect(streamSnapshot()).toEqual(OLD);

    // Повтор: диск ожил — новый фейк с тем, что реально записано
    const healed = new StudentRepoFake().seed(
      env.students.restoredOrThrow(STUDENT_1).snapshot(),
      walking(STUDENT_2, SB, [SA]),
    );
    serveByStream(healed, STUDENT_1, STUDENT_2);

    const out = expectOk(
      await uc({ ...env.deps, students: healed }).handle(input, mentor, REQ),
    );

    expect(out.credited).toEqual([{ studentId: STUDENT_2, stepIds: [SN] }]);
    expect(streamSnapshot()).toEqual(WITH_BEHIND);
    expect(healed.restoredOrThrow(STUDENT_2).hasCompleted(SN)).toBe(true);
    expect(lastRecord()?.writes.map((w) => w.aggregate)).toEqual([
      'student',
      'stream',
    ]);
  });
});
