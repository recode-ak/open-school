import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import {
  StreamCardScreenDef,
  StudyHubScreenDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { LapseWarningNotificationCode } from './lapse-warning.ncode';

// Код предупреждения студенту «скоро запишем „перестал учиться“» (событие
// `lapseWarning`): название потока (`getStream`) и текущий шаг
// (`getStudentIdle`) — от имени студента-получателя, дни — из payload.
// Ссылки: «▶️ К учёбе» — шаг занятия текущего шага, без шага или при отказе
// чтения простоя — «Моя учёба» с записью потока; «🚪 Покинуть учёбу» —
// карточка потока из payload. Тексты — снимки примеров.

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
  days: 30,
} as const;

const code = new LapseWarningNotificationCode();

/** Ответ `getStudentIdle` на предупреждении: простой идёт. */
const idleOf = (
  next?: typeof STEP & { lessonTitle: string; lessonIndex: number },
) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 30,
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

const CARD = StreamCardScreenDef.at({ streamId: STREAM });

describe('lapseWarning — данные и ссылки', () => {
  test('Н-1. поток и текущий шаг — от имени получателя, дни — из payload; ссылки — шаг занятия и карточка потока', async () => {
    const stub = stubOf();

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({ streamTitle: 'Поток 1', days: 30, next: STEP }),
    );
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
      CARD,
    ]);
  });

  test.each([
    { when: 'текущего шага нет', answer: ok(idleOf()) },
    {
      when: 'отказ чтения простоя',
      answer: err(StudentErrors.NOT_FOUND.make()),
    },
  ])(
    'Н-1. $when — «▶️ К учёбе» ведёт в «Моя учёба» с записью потока',
    async ({ answer }) => {
      const stub = stubOf().answer(GetStudentIdleUcDef, answer);

      const loaded = await load(stub);

      expect(loaded).toEqual(ok({ streamTitle: 'Поток 1', days: 30 }));
      const data = loaded.ok ? loaded.value : undefined;
      expect(code.links(data, payload)).toEqual([
        StudyHubScreenDef.at({ streamId: STREAM }),
        CARD,
      ]);
    },
  );

  test('пауза в простое кончилась сроком — её последний день в данных: «не считая паузы по …»', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok({
        ...idleOf({ ...STEP, lessonTitle: 'Слои', lessonIndex: 2 }),
        pauseInIdleLastDay: '2026-12-23',
      }),
    );

    expect(await load(stub)).toEqual(
      ok({
        streamTitle: 'Поток 1',
        days: 30,
        next: STEP,
        pauseLastDay: '2026-12-23',
      }),
    );
  });

  test('Н-1. отказ чтения потока — данные без названия', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(ok({ days: 30, next: STEP }));
  });
});
