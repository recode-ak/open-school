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

// Код итога по модулю студенту: название потока читается от имени студента,
// исход — из payload события `completed`. У `advanced` дополнительно читается
// место модуля в курсе: следующего модуля нет — `isLastModule` (поздравление
// «Курс пройден»); отказ чтения — как «не последний», уведомление уходит.
// У `not_advanced` и `unfinished` место модуля не читается. Получатель —
// владелец записи (`userId` из payload); тексты — `study-outcome.view.test.ts`.
// Ссылка — «Что дальше?» потока из события.

const STREAM = streamId(1);
const COURSE = '00000000-0000-4000-8000-0000000a0001';

const payloadOf = (outcome: 'advanced' | 'not_advanced' | 'unfinished') => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: MODULE,
  outcome,
});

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

    const result = await code.load({
      payload: payloadOf('advanced'),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced', isLastModule: true }),
    );
    expect(callsOf(stub, 'getModulePlace').map((call) => call.input)).toEqual([
      { moduleId: MODULE },
    ]);
  });

  test('advanced, следующий модуль есть — поля isLastModule нет; название — из getStream по streamId события', async () => {
    const stub = stubOf(nextPlace);

    const result = await code.load({
      payload: payloadOf('advanced'),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced' }),
    );
    expect(callsOf(stub, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
  });

  test('advanced, место пусто (ok(undefined)) — модуль вне опубликованных курсов: поля isLastModule нет', async () => {
    const stub = stubOf().answer(GetModulePlaceUcDef, ok(undefined));

    const result = await code.load({
      payload: payloadOf('advanced'),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced' }),
    );
  });

  test('advanced, место модуля не читается — поля нет, загрузка не падает', async () => {
    const stub = stubOf().answer(
      GetModulePlaceUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    const result = await code.load({
      payload: payloadOf('advanced'),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', outcome: 'advanced' }),
    );
  });

  test.each(['not_advanced', 'unfinished'] as const)(
    'исход %s — место модуля не читается, isLastModule не появляется даже у последнего модуля',
    async (outcome) => {
      const stub = stubOf(lastPlace);

      const result = await code.load({
        payload: payloadOf(outcome),
        read: stub.read,
        plugs: stub.plugs,
      });

      expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1', outcome }));
      expect(callsOf(stub, 'getModulePlace')).toEqual([]);
    },
  );
});

describe('studyOutcome — ссылка', () => {
  test('одна ссылка — «Что дальше?» потока из события', () => {
    const data = { streamTitle: 'Поток 1', outcome: 'advanced' as const };

    expect(code.links(data, payloadOf('advanced'))).toEqual([
      StreamNextScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
