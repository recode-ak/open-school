import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { StudyHubScreenDef, StudyStepScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudentKeptNotificationCode } from './student-kept.ncode';

// Код уведомления студенту «Ментор оставил тебя» (событие `mentorKept`):
// название потока (`getStream`) и текущий шаг (`getStudentIdle`) — от имени
// студента-получателя. Ссылка «▶️ К учёбе» — шаг занятия текущего шага;
// шага нет или простой не прочитан — «Моя учёба» с записью этого потока.
// Название не прочитано — данные без него. Тексты — снимки примеров.

const STREAM = streamId(1);
const STEP = {
  projectId: '00000000-0000-4000-8000-0000000f1001',
  lessonId: '00000000-0000-4000-8000-0000000f2001',
  stepId: '00000000-0000-4000-8000-0000000f3001',
};

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  until: Date.UTC(2026, 11, 26, 19),
} as const;

const code = new StudentKeptNotificationCode();

/** Ответ `getStudentIdle` после «Оставить»: дело ментора не ждёт. */
const idleOf = (
  next?: typeof STEP & { lessonTitle: string; lessonIndex: number },
) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 7,
  stalled: true,
  idle: false,
  progress: { completed: 3, total: 12 },
  pause: NO_PAUSE,
  ...(next === undefined ? {} : { next }),
});

const stubOf = () =>
  new ReadStub()
    .answer(
      GetStreamUcDef,
      ok(streamOf(1, { status: 'active', title: 'Поток 1' })),
    )
    .answer(
      GetStudentIdleUcDef,
      ok(idleOf({ ...STEP, lessonTitle: 'Слои', lessonIndex: 2 })),
    );

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ payload }));

describe('studentKept — данные и ссылка', () => {
  test('Н-1. название потока и текущий шаг — от имени получателя; ссылка — шаг занятия', async () => {
    const stub = stubOf();

    const loaded = await load(stub);

    expect(loaded).toEqual(ok({ streamTitle: 'Поток 1', next: STEP }));
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      {
        uc: 'getStudentIdle',
        input: { streamId: STREAM, studentId: CANDIDATE_RECORD },
      },
    ]);
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyStepScreenDef.at({ streamId: STREAM, ...STEP }),
    ]);
  });

  test.each([
    { when: 'текущего шага нет', answer: ok(idleOf()) },
    {
      when: 'отказ чтения простоя',
      answer: err(StudentErrors.NOT_FOUND.make()),
    },
  ])(
    'Н-1. $when — ссылка на «Моя учёба» с записью потока',
    async ({ answer }) => {
      const stub = stubOf().answer(GetStudentIdleUcDef, answer);

      const loaded = await load(stub);

      expect(loaded).toEqual(ok({ streamTitle: 'Поток 1' }));
      const data = loaded.ok ? loaded.value : undefined;
      expect(code.links(data, payload)).toEqual([
        StudyHubScreenDef.at({ streamId: STREAM }),
      ]);
    },
  );

  test('Н-1. отказ чтения потока — данные без названия, ссылка на шаг остаётся', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(ok({ next: STEP }));
  });
});
