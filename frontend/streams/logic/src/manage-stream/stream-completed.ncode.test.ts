import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { streamId, streamOf } from '../streams-world.test-kit';
import { StreamCompletedNotificationCode } from './stream-completed.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код личного уведомления выпускнику «Поток завершён»: название потока и
// день удаления темы — из `getStream`, читается от имени получателя
// (D-UI-23). Исход и «Что дальше?» в сообщении не участвуют: итог
// приходит отдельным `studyOutcome`, выбор — с карточки потока и
// напоминания. Дня нет — у потока нет живой темы (вариант текста «темы нет»).
// Получателей решает `listTopicWarningRecipients`; тексты вариантов —
// `stream-completed.view.test.ts`. Ссылок нет.

const STREAM = streamId(1);
const payload = { streamId: STREAM } as const;

const code = new StreamCompletedNotificationCode();

const stubOf = (stream = streamOf(1, { topicRemovalDay: '2026-12-09' })) =>
  new ReadStub().answer(GetStreamUcDef, ok(stream));

describe('streamCompleted — данные', () => {
  test('название и день удаления — из getStream, других полей нет; чтение — только getStream по streamId события', async () => {
    const stub = stubOf();

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect<unknown>(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', topicRemovalDay: '2026-12-09' }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('живой темы нет (getStream без дня удаления) — данные без topicRemovalDay', async () => {
    const stub = stubOf(streamOf(1));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect<unknown>(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
  });
});
