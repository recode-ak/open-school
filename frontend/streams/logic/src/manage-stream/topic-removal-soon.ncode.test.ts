import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { StreamNextScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_USER,
  streamId,
  streamOf,
  studentOf,
} from '../streams-world.test-kit';
import { TopicRemovalSoonNotificationCode } from './topic-removal-soon.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код напоминания «Тема потока скоро удалится» (за двое суток): название
// потока и день удаления темы — из `getStream`, исход записи — из
// `getStudentInStream`; оба читаются от имени получателя (D-UI-23). Дня нет —
// тему сняли между событием и чтением (вариант текста «скоро»). Получателей решает
// `listTopicWarningRecipients`; тексты вариантов — `topic-removal-soon.view.test.ts`.
// Ссылка — «Что дальше?» этого потока.

const STREAM = streamId(1);
const payload = { streamId: STREAM } as const;

const code = new TopicRemovalSoonNotificationCode();

/** Ответ `getStudentInStream`: запись есть и она `passed` или нет; `student` не задан — записи нет. */
const recordOf = (passed?: boolean) =>
  ok(
    passed === undefined
      ? {}
      : { student: studentOf(CANDIDATE_USER, STREAM, { passed }) },
  );

const stubOf = (
  stream = streamOf(1, { topicRemovalDay: '2026-12-09' }),
  record = recordOf(true),
) =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(stream))
    .answer(GetStudentInStreamUcDef, record);

describe('topicRemovalSoon — данные', () => {
  test('название и день удаления — из getStream, canChooseNext — «прошёл» из записи; чтения по streamId события', async () => {
    const stub = stubOf();

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toEqual(
      ok({
        streamTitle: 'Поток 1',
        topicRemovalDay: '2026-12-09',
        canChooseNext: true,
      }),
    );
    expect([...stub.calls].sort((a, b) => a.uc.localeCompare(b.uc))).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      { uc: 'getStudentInStream', input: { streamId: STREAM } },
    ]);
  });

  test('модуль не пройден — canChooseNext: false («дальше» недоступно)', async () => {
    const stub = stubOf(undefined, recordOf(false));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toEqual(
      ok({
        streamTitle: 'Поток 1',
        topicRemovalDay: '2026-12-09',
        canChooseNext: false,
      }),
    );
  });

  test('записи в потоке нет — canChooseNext: false, уведомление не падает', async () => {
    const stub = stubOf(undefined, recordOf());

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toEqual(
      ok({
        streamTitle: 'Поток 1',
        topicRemovalDay: '2026-12-09',
        canChooseNext: false,
      }),
    );
  });

  test('живой темы нет (getStream без дня удаления) — данные без topicRemovalDay', async () => {
    const stub = stubOf(streamOf(1));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', canChooseNext: true }),
    );
  });
});

describe('topicRemovalSoon — ссылка', () => {
  test('одна ссылка — «Что дальше?» потока из события', () => {
    const data = {
      streamTitle: 'Поток 1',
      topicRemovalDay: '2026-12-09',
      canChooseNext: true,
    };

    expect(code.links?.(data, payload)).toEqual([
      StreamNextScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
