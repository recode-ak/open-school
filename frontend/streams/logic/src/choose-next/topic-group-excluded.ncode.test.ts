import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { SchoolHubScreenDef, StreamNextScreenDef } from '@o-scl/ui';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { TopicGroupExcludedNotificationCode } from './topic-group-excluded.ncode';
import { TopicGroupExcludedOnChoiceNotificationCode } from './topic-group-excluded-on-choice.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Коды сообщения о выводе из группы после удаления темы потока — два повода
// одного текста: удаление темы (`topicRemoved`, получатели —
// `listStreamGroupExclusions`) и смена выбора после него
// (`nextPreferenceChosen`, получатели — `listGroupExclusions`: пусто —
// тишина). От имени получателя — название потока и день завершения по его
// зоне (`getStream`); дня нет — без него; потока не прочитать — отказ:
// сообщения нет. Ссылки — «🤔 Что дальше?» этого потока и «Школа». Тексты —
// снимки примеров.

const STREAM = streamId(1);

/** 01.12.2026 20:00 UTC — по зоне получателя (UTC+5) уже 02.12.2026. */
const LATE_EVENING = Date.UTC(2026, 11, 1, 20, 0);

const removed = { streamId: STREAM } as const;
const chosen = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: '00000000-0000-4000-8000-0000000e0004',
  preference: 'undecided',
} as const;

const topic = new TopicGroupExcludedNotificationCode();
const choice = new TopicGroupExcludedOnChoiceNotificationCode();

const stubOf = (extra: Record<string, unknown> = {}) =>
  new ReadStub().answer(
    GetStreamUcDef,
    ok(
      streamOf(1, {
        title: 'Поток 1',
        status: 'completed',
        completedAt: LATE_EVENING,
        ...extra,
      }),
    ),
  );

describe('topicGroupExcluded — удаление темы', () => {
  test('название и день завершения по зоне получателя — getStream потока из payload', async () => {
    const stub = stubOf();

    expect(
      await topic.load(
        stub.notificationContext({ place: PLACE, payload: removed }),
      ),
    ).toEqual(ok({ streamTitle: 'Поток 1', endedDay: '2026-12-02' }));
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('дня завершения у потока нет — данные без endedDay', async () => {
    const stub = stubOf({ completedAt: undefined });

    expect(
      await topic.load(
        stub.notificationContext({ place: PLACE, payload: removed }),
      ),
    ).toEqual(ok({ streamTitle: 'Поток 1' }));
  });

  test('поток не прочитан — отказ: без названия сообщения нет', async () => {
    const error = StreamErrors.NOT_FOUND.make({ streamId: STREAM });
    const stub = new ReadStub().answer(GetStreamUcDef, err(error));

    expect(
      await topic.load(
        stub.notificationContext({ place: PLACE, payload: removed }),
      ),
    ).toEqual(err(error));
  });

  test('ссылки — «Что дальше?» этого потока и «Школа»', () => {
    expect(topic.links(undefined, removed)).toEqual([
      StreamNextScreenDef.at({ streamId: STREAM }),
      SchoolHubScreenDef.at({}),
    ]);
  });
});

describe('topicGroupExcludedOnChoice — смена выбора после удаления темы', () => {
  test('те же данные по потоку из payload выбора', async () => {
    const stub = stubOf();

    expect(
      await choice.load(
        stub.notificationContext({ place: PLACE, payload: chosen }),
      ),
    ).toEqual(ok({ streamTitle: 'Поток 1', endedDay: '2026-12-02' }));
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });

  test('ссылки — «Что дальше?» этого потока и «Школа»', () => {
    expect(choice.links(undefined, chosen)).toEqual([
      StreamNextScreenDef.at({ streamId: STREAM }),
      SchoolHubScreenDef.at({}),
    ]);
  });
});
