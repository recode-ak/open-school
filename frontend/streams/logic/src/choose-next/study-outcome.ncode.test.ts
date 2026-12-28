import { describe, expect, test } from 'bun:test';
import { GetModulePlaceUcDef } from '@o-scl/domain/course/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { StreamNextScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  MODULE,
  NEXT_MODULE,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudyOutcomeNotificationCode } from './study-outcome.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код итога по модулю студенту: название потока читается от имени студента,
// исход — из payload события `completed`. У `advanced` дополнительно читается
// место модуля в курсе: следующего модуля нет — `isLastModule` (поздравление
// «Курс пройден»); отказ чтения — как «не последний», уведомление уходит.
// У `not_advanced` и `unfinished` место модуля не читается. Получатель —
// владелец записи (`userId` из payload); тексты — `study-outcome.view.test.ts`.
// Ссылка — «Что дальше?» потока из события. Срок окна отзывов — строка об
// отзыве ментора — из контракта отзывов, у всех исходов (Н-1).

const STREAM = streamId(1);
const COURSE = '00000000-0000-4000-8000-0000000a0001';

const payloadOf = (outcome: 'advanced' | 'not_advanced' | 'unfinished') => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: MODULE,
  outcome,
});

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const BROKEN = CoreErrors.SERVER_INTERNAL.make();

const code = new StudyOutcomeNotificationCode();

const lastPlace = ok({ courseId: COURSE, isFirst: true, isLast: true });
const nextPlace = ok({
  courseId: COURSE,
  isFirst: true,
  isLast: false,
  nextModuleId: NEXT_MODULE,
});

const stubOf = (place = lastPlace) =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetModulePlaceUcDef, place);

const callsOf = (stub: ReadStub, uc: string) =>
  stub.calls.filter((call) => call.uc === uc);

describe('studyOutcome — данные по исходам', () => {
  test('advanced, следующего модуля нет — isLastModule: true; место читается по moduleId из payload', async () => {
    const stub = stubOf(lastPlace);

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('advanced'),
      }),
    );

    expect(result).toEqual(
      ok({
        streamTitle: 'Поток 1',
        outcome: 'advanced',
        isLastModule: true,
        reviewWindowDays: 3,
      }),
    );
    expect(callsOf(stub, 'getModulePlace').map((call) => call.input)).toEqual([
      { moduleId: MODULE },
    ]);
  });

  test('advanced, следующий модуль есть — поля isLastModule нет; название — из getStream по streamId события', async () => {
    const stub = stubOf(nextPlace);

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('advanced'),
      }),
    );

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced', reviewWindowDays: 3 }),
    );
    expect(callsOf(stub, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
  });

  test('advanced, место пусто (ok(undefined)) — модуль вне опубликованных курсов: поля isLastModule нет', async () => {
    const stub = stubOf().answer(GetModulePlaceUcDef, ok(undefined));

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('advanced'),
      }),
    );

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced', reviewWindowDays: 3 }),
    );
  });

  test('advanced, место модуля не читается — поля нет, загрузка не падает', async () => {
    const stub = stubOf().answer(
      GetModulePlaceUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('advanced'),
      }),
    );

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced', reviewWindowDays: 3 }),
    );
  });

  test.each(['not_advanced', 'unfinished'] as const)(
    'исход %s — место модуля не читается, isLastModule не появляется даже у последнего модуля',
    async (outcome) => {
      const stub = stubOf(lastPlace);

      const result = await code.load(
        stub.notificationContext({ place: PLACE, payload: payloadOf(outcome) }),
      );

      expect(result).toStrictEqual(
        ok({ streamTitle: 'Поток 1', outcome, reviewWindowDays: 3 }),
      );
      expect(callsOf(stub, 'getModulePlace')).toEqual([]);
    },
  );
});

describe('studyOutcome — поток не прочитан', () => {
  const load = (
    error: typeof SILENT | typeof BROKEN,
    outcome: 'advanced' | 'not_advanced',
  ) =>
    code.load(
      stubOf(lastPlace)
        .answer(GetStreamUcDef, err(error))
        .notificationContext({ place: PLACE, payload: payloadOf(outcome) }),
    );

  test('polis молчит — уходит без названия, место модуля читается как обычно', async () => {
    expect(await load(SILENT, 'advanced')).toStrictEqual(
      ok({ outcome: 'advanced', isLastModule: true, reviewWindowDays: 3 }),
    );
    expect(await load(SILENT, 'not_advanced')).toStrictEqual(
      ok({ outcome: 'not_advanced', reviewWindowDays: 3 }),
    );
  });

  test('прочий отказ — отказ уведомления', async () => {
    expect(await load(BROKEN, 'advanced')).toEqual(err(BROKEN));
  });
});

describe('studyOutcome — срок окна отзывов', () => {
  test.each(['advanced', 'not_advanced', 'unfinished'] as const)(
    'Н-1. исход %s — в данных срок окна отзывов 3 дн. из контракта отзывов',
    async (outcome) => {
      const result = await code.load(
        stubOf(nextPlace).notificationContext({
          place: PLACE,
          payload: payloadOf(outcome),
        }),
      );

      expect(result).toMatchObject(ok({ reviewWindowDays: 3 }));
    },
  );
});

describe('studyOutcome — ссылка', () => {
  test('одна ссылка — «Что дальше?» потока из события', () => {
    const data = {
      streamTitle: 'Поток 1',
      outcome: 'advanced' as const,
      reviewWindowDays: 3,
    };

    expect(code.links(data, payloadOf('advanced'))).toEqual([
      StreamNextScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
