import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import {
  PauseTermScreenDef,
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

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код предупреждения студенту «скоро запишем „перестал учиться“» (событие
// `lapseWarning`): название потока (`getStream`) и текущий шаг
// (`getStudentIdle`) — от имени студента-получателя, дни — из payload.
// Ссылки: «▶️ К учёбе» — шаг занятия текущего шага, без шага или при отказе
// чтения простоя — «Моя учёба» с записью потока; «⏸ Пауза» — экран срока
// своей записи, пока пауза осталась в потоке (`pause.offer` ≠ `none`);
// «🚪 Покинуть учёбу» — карточка потока из payload. Тексты — снимки примеров.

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

/** Ответ `getStudentIdle` на предупреждении: простой идёт, пауза не бралась (30 из 30). */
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
  code.load(stub.notificationContext({ place: PLACE, payload }));

const CARD = StreamCardScreenDef.at({ streamId: STREAM });
const PAUSE_TERM = PauseTermScreenDef.at({
  streamId: STREAM,
  studentId: CANDIDATE_RECORD,
});
/** Пауза в данных при `NO_PAUSE`: взять можно, осталось 30 дн. */
const PAUSE_NEW = { offer: 'new', leftDays: 30 } as const;

describe('lapseWarning — данные и ссылки', () => {
  test('Н-1. поток, текущий шаг и пауза — от имени получателя, дни — из payload; ссылки — шаг занятия, экран срока паузы и карточка потока', async () => {
    const stub = stubOf();

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({ streamTitle: 'Поток 1', days: 30, pause: PAUSE_NEW, next: STEP }),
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
      PAUSE_TERM,
      CARD,
    ]);
  });

  test('Н-1. текущего шага нет — «▶️ К учёбе» ведёт в «Моя учёба» с записью потока', async () => {
    const stub = stubOf().answer(GetStudentIdleUcDef, ok(idleOf()));

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({ streamTitle: 'Поток 1', days: 30, pause: PAUSE_NEW }),
    );
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
      PAUSE_TERM,
      CARD,
    ]);
  });

  test('Н-1. отказ чтения простоя — «Моя учёба» с записью потока; паузы нет ни в данных, ни в ссылках', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      err(StudentErrors.NOT_FOUND.make()),
    );

    const loaded = await load(stub);

    expect(loaded).toEqual(ok({ streamTitle: 'Поток 1', days: 30 }));
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
      CARD,
    ]);
  });

  test('день после паузы (offer extend) — пауза в данных с продлением и остатком, ссылка на экран срока та же', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok({
        ...idleOf({ ...STEP, lessonTitle: 'Слои', lessonIndex: 2 }),
        pause: {
          ...NO_PAUSE,
          count: 1,
          days: 14,
          leftDays: 16,
          offer: 'extend',
        },
      }),
    );

    const loaded = await load(stub);

    expect(loaded.ok ? loaded.value.pause : undefined).toEqual({
      offer: 'extend',
      leftDays: 16,
    });
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyStepScreenDef.at({ streamId: STREAM, ...STEP }),
      PAUSE_TERM,
      CARD,
    ]);
  });

  test('паузы в потоке не осталось (offer none) — ни строки паузы в данных, ни ссылки', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok({
        ...idleOf({ ...STEP, lessonTitle: 'Слои', lessonIndex: 2 }),
        pause: {
          ...NO_PAUSE,
          count: 2,
          days: 30,
          leftDays: 0,
          offer: 'none',
          noneReason: 'no_left',
        },
      }),
    );

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({ streamTitle: 'Поток 1', days: 30, next: STEP }),
    );
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyStepScreenDef.at({ streamId: STREAM, ...STEP }),
      CARD,
    ]);
  });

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
        pause: PAUSE_NEW,
      }),
    );
  });

  test('Н-1. отказ чтения потока — данные без названия', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(
      ok({ days: 30, pause: PAUSE_NEW, next: STEP }),
    );
  });
});
