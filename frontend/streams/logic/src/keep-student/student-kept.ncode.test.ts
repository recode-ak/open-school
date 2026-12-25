import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import {
  PauseTermScreenDef,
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
import { StudentKeptNotificationCode } from './student-kept.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления студенту «👤 Ментор знает…» (событие `mentorKept`):
// название потока (`getStream`), текущий шаг, даты цепочки срока и пауза
// (`getStudentIdle`) — от имени студента-получателя; даты — днями получателя
// (место мира — `Asia/Oral`). Ссылка «▶️ К учёбе» — шаг занятия текущего
// шага; шага нет или простой не прочитан — «Моя учёба» с записью этого
// потока. Пауза в потоке осталась — её остаток и ссылка «⏸ Пауза» на экран
// срока паузы; не осталось или простой не прочитан — ни того, ни другого.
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

/** Предупреждение 13 мая, ментору 15 мая, запись 17 мая — обходы 00:00 школы (UTC+5). */
const LAPSE = {
  warnAt: Date.UTC(2027, 4, 12, 19),
  warned: false,
  mentorAt: Date.UTC(2027, 4, 14, 19),
  recordAt: Date.UTC(2027, 4, 16, 19),
};

/** Ответ `getStudentIdle` после «Напомнить позже»: задача ментора не ждёт. */
const idleOf = (
  next?: typeof STEP & { lessonTitle: string; lessonIndex: number },
  extra: Record<string, unknown> = {},
) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 7,
  stalled: true,
  idle: false,
  progress: { completed: 3, total: 12 },
  pause: NO_PAUSE,
  lapse: LAPSE,
  ...(next === undefined ? {} : { next }),
  ...extra,
});

const NEXT = { ...STEP, lessonTitle: 'Слои', lessonIndex: 2 };

/** Даты цепочки днями получателя (`Asia/Oral`). */
const LAPSE_DAYS = {
  warned: false,
  warnDay: '2027-05-13',
  recordDay: '2027-05-17',
};

const stubOf = () =>
  new ReadStub()
    .answer(
      GetStreamUcDef,
      ok(streamOf(1, { status: 'active', title: 'Поток 1' })),
    )
    .answer(GetStudentIdleUcDef, ok(idleOf(NEXT)));

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ place: PLACE, payload }));

describe('studentKept — данные и ссылка', () => {
  test('Н-1. название потока, текущий шаг, даты цепочки днями получателя и остаток паузы — от имени получателя; ссылки — шаг занятия и экран срока паузы', async () => {
    const stub = stubOf();

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({
        streamTitle: 'Поток 1',
        next: STEP,
        lapse: LAPSE_DAYS,
        pause: { leftDays: 30 },
      }),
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
      PauseTermScreenDef.at({
        streamId: STREAM,
        studentId: CANDIDATE_RECORD,
      }),
    ]);
  });

  test('Н-1. текущего шага нет — «▶️ К учёбе» на «Моя учёба» с записью потока, пауза на месте', async () => {
    const stub = stubOf().answer(GetStudentIdleUcDef, ok(idleOf()));

    const loaded = await load(stub);

    expect(loaded).toEqual(
      ok({
        streamTitle: 'Поток 1',
        lapse: LAPSE_DAYS,
        pause: { leftDays: 30 },
      }),
    );
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
      PauseTermScreenDef.at({
        streamId: STREAM,
        studentId: CANDIDATE_RECORD,
      }),
    ]);
  });

  test('Н-1. отказ чтения простоя — ни дат, ни паузы: одна ссылка на «Моя учёба»', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      err(StudentErrors.NOT_FOUND.make()),
    );

    const loaded = await load(stub);

    expect(loaded).toEqual(ok({ streamTitle: 'Поток 1' }));
    const data = loaded.ok ? loaded.value : undefined;
    expect(code.links(data, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
    ]);
  });

  test('Н-2. паузы в потоке не осталось — ни остатка, ни ссылки «⏸ Пауза»', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok(
        idleOf(NEXT, {
          pause: {
            ...NO_PAUSE,
            count: 2,
            days: 30,
            leftDays: 0,
            offer: 'none',
            noneReason: 'no_left',
          },
        }),
      ),
    );

    const loaded = await load(stub);

    const data = loaded.ok ? loaded.value : undefined;
    expect(data?.pause).toBeUndefined();
    expect(code.links(data, payload)).toEqual([
      StudyStepScreenDef.at({ streamId: STREAM, ...STEP }),
    ]);
  });

  test('Н-2. после предупреждения — день предупреждения, которое было', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok(idleOf(NEXT, { lapse: { ...LAPSE, warned: true } })),
    );

    const loaded = await load(stub);

    expect(loaded.ok ? loaded.value.lapse : undefined).toEqual({
      ...LAPSE_DAYS,
      warned: true,
    });
  });

  test('Н-2. прогноза цепочки нет — строки «📅» нет', async () => {
    const stub = stubOf().answer(
      GetStudentIdleUcDef,
      ok(idleOf(NEXT, { lapse: undefined })),
    );

    const loaded = await load(stub);

    expect(loaded.ok ? loaded.value.lapse : 'отказ').toBeUndefined();
  });

  test('Н-1. отказ чтения потока — данные без названия, ссылка на шаг остаётся', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(
      ok({ next: STEP, lapse: LAPSE_DAYS, pause: { leftDays: 30 } }),
    );
  });
});

// Даты цепочки — по месту получателя (D-UI-202), как «📅» на задаче «Учёба
// стоит» (SC-16 шаг 4); у студента западнее школы (Москва, UTC+3) обходы
// 00:00 школы приходятся на вечер предыдущего дня.
describe('studentKept — место получателя', () => {
  test('студент западнее школы — дни предупреждения и записи его днём', async () => {
    const loaded = await code.load(
      stubOf().notificationContext({
        place: { locale: 'ru-RU', timeZone: 'Europe/Moscow' },
        payload,
      }),
    );

    expect(loaded.ok ? loaded.value.lapse : undefined).toEqual({
      warned: false,
      warnDay: '2027-05-12',
      recordDay: '2027-05-16',
    });
  });
});
