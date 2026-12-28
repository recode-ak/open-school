import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { CompleteStepUc } from './complete-step.uc';
import {
  done,
  inSession,
  issued,
  MINUTE,
  makeEnv,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stranger,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Перенос `api/student/complete-step-uc.test.ts`. Студент своё — Policy isSelf
// (legacy `canCompleteStep` не применялся). «Студент не найден» —
// `not_found`, а не `access`. Отметить можно только текущий шаг живой записи;
// последний шаг публикует `programFinished` (правила — `StudentAr.completeStep`).

const NEW_STEP = '55555555-5555-4555-8555-555555555555';

let env: ReturnType<typeof makeEnv>;
const uc = () => new CompleteStepUc(env.deps, StreamModuleDef);
const run = (
  stepId = STEP_1,
  caller: Caller<StreamUser> = owner,
  streamId = STREAM,
) => uc().handle({ studentId: STUDENT, streamId, stepId }, caller, REQ);
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  env.seedStudents(inSession());
});

describe('CompleteStepUc', () => {
  it('завершает шаг и выдаёт следующий: level step, запись сохранена', async () => {
    expect(expectOk(await run())).toEqual({
      level: 'step',
      currentStepId: STEP_2,
    });

    expect(stored().steps.map((s) => [s.stepId, s.status])).toEqual([
      [STEP_1, 'completed'],
      [STEP_2, 'issued'],
    ]);
    expect(stored().currentStepId).toBe(STEP_2);
    expect(env.students.saved).toHaveLength(1);
  });

  // Участников ждут долго: за это время ментор меняет ещё не выданный шаг
  it('пока читали студента, поток обновили, — следующий шаг по новому составу', async () => {
    const [project] = streamOf('active').contentSnapshot;
    const lesson = project?.lessons[0];
    if (!project || !lesson) throw new Error('в потоке нет урока');
    const lessons = [{ ...lesson, stepIds: [STEP_1, NEW_STEP] }];
    const read = env.students.findById;
    env.students.findById = async (uuid) => {
      env.seedStreams(
        streamOf('active', {
          contentSnapshot: [{ ...project, lessons }],
          version: 1,
        }),
      );
      return read(uuid);
    };

    expect(expectOk(await run())).toEqual({
      level: 'step',
      currentStepId: NEW_STEP,
    });
    expect(stored().currentStepId).toBe(NEW_STEP);
  });

  it('повтор завершённого шага — already_completed, запись не пишется', async () => {
    env.seedStudents(
      inSession({
        steps: [done(STEP_1), issued(STEP_2)],
        currentStepId: STEP_2,
      }),
    );
    expect(expectOk(await run(STEP_1))).toEqual({
      level: 'already_completed',
      currentStepId: STEP_2,
    });
    expect(env.students.saved).toEqual([]);
  });

  it('последний шаг программы: level stream, публикуются programFinished и sessionClosed (program_end) — по одному разу, занятие закрыто', async () => {
    // Шаг 1 отмечен до начала занятия: окно `[startedAt, endedAt]` включительно,
    // иначе он попал бы в итог занятия наравне с последним.
    env.seedStudents(
      inSession({
        steps: [done(STEP_1, T0 - MINUTE, T0 - MINUTE), issued(STEP_2)],
        currentStepId: STEP_2,
      }),
    );
    const at = T0 + 25 * MINUTE;
    env.ctx.setNow(at);

    expect(expectOk(await run(STEP_2))).toEqual({
      level: 'stream',
      completed: true,
    });

    expect(stored().studySessions).toMatchObject([
      { startedAt: T0, endedAt: at, closedBy: 'program_end' },
    ]);
    const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
    expect(
      env.ctx.published
        .map((e) => [e.name, e.payload] as const)
        .sort(([a], [b]) => a.localeCompare(b)),
    ).toEqual([
      ['stream.student.programFinished', ids],
      [
        'stream.student.sessionClosed',
        {
          ...ids,
          closedBy: 'program_end',
          startedAt: T0,
          endedAt: at,
          durationMinutes: 25,
          steps: 1,
        },
      ],
    ]);
  });

  it('запись abandoned закрыта — STUDENT_STUDY_CLOSED, запись не меняется, событий нет', async () => {
    env.seedStudents(studentState('abandoned', { steps: [issued(STEP_1)] }));

    expectErr(await run(), 'STUDENT_STUDY_CLOSED');

    expect(stored().steps).toEqual([issued(STEP_1)]);
    expect(env.students.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });

  it('студента нет — STUDENT_NOT_FOUND', async () => {
    expectErr(
      await uc().handle(
        {
          studentId: '99999999-9999-4999-8999-999999999999',
          streamId: STREAM,
          stepId: STEP_1,
        },
        owner,
        REQ,
      ),
      'STUDENT_NOT_FOUND',
    );
  });

  it('потока нет — STREAM_NOT_FOUND', async () => {
    expectErr(
      await run(STEP_1, owner, '99999999-9999-4999-8999-999999999999'),
      'STREAM_NOT_FOUND',
    );
  });
});

describe('CompleteStepUc — права (Т8)', () => {
  it('чужой студент — ACCESS_DENIED, запись не меняется', async () => {
    expectErr(await run(STEP_1, stranger), 'ACCESS_DENIED');
    expect(stored()).toEqual(inSession());
    expect(env.students.saved).toEqual([]);
  });
});
