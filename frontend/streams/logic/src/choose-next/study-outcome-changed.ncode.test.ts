import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { StreamNextScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  MODULE,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudyOutcomeChangedNotificationCode } from './study-outcome-changed.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код сообщения студенту «итог по модулю изменён»: название потока читается от
// имени студента, новый и прежний исходы — из payload события `outcomeChanged`.
// Других чтений нет: у последнего модуля курса поздравления в смене итога не
// будет, текст нового итога о следующем модуле не говорит. Получатель — владелец записи
// (`userId` из payload), «один раз на смену, повтор и первая постановка — без
// сообщения» решает домен (события) и проверено сквозным тестом
// `study-outcome.e2e.test.ts`; тексты — `study-outcome-changed.view.test.ts`.
// Ссылка — «Что дальше?» потока из события, как у первого сообщения об итоге.

const STREAM = streamId(1);

type Outcome = 'advanced' | 'not_advanced' | 'unfinished';

const payloadOf = (outcome: Outcome, previousOutcome: Outcome) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: MODULE,
  outcome,
  previousOutcome,
});

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const BROKEN = CoreErrors.SERVER_INTERNAL.make();

const code = new StudyOutcomeChangedNotificationCode();

const stubOf = () => new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

describe('studyOutcomeChanged — данные', () => {
  test('новый и прежний исходы — из payload, название — из getStream; чтение одно, место модуля не читается даже при advanced', async () => {
    const stub = stubOf();

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf('advanced', 'not_advanced'),
      }),
    );

    expect(result).toStrictEqual(
      ok({
        streamTitle: 'Поток 1',
        outcome: 'advanced',
        previousOutcome: 'not_advanced',
      }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });
});

describe('studyOutcomeChanged — поток не прочитан', () => {
  const load = (error: typeof SILENT | typeof BROKEN) =>
    code.load(
      stubOf()
        .answer(GetStreamUcDef, err(error))
        .notificationContext({
          place: PLACE,
          payload: payloadOf('advanced', 'not_advanced'),
        }),
    );

  test('polis молчит — уходит без названия', async () => {
    expect(await load(SILENT)).toStrictEqual(
      ok({ outcome: 'advanced', previousOutcome: 'not_advanced' }),
    );
  });

  test('прочий отказ — отказ уведомления', async () => {
    expect(await load(BROKEN)).toEqual(err(BROKEN));
  });
});

describe('studyOutcomeChanged — ссылка', () => {
  test('одна ссылка — «Что дальше?» потока из события', () => {
    const data = { streamTitle: 'Поток 1', outcome: 'not_advanced' };

    expect(code.links(data, payloadOf('not_advanced', 'advanced'))).toEqual([
      StreamNextScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
