import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { StreamCardScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudyStalledNotificationCode } from './study-stalled.ncode';

// Код уведомления студенту «Учёба стоит»: дни — из payload события (на момент
// прогона Job), название потока — одно чтение `getStream` по потоку из payload
// (у человека может быть несколько записей, предупреждение называет поток).
// Отказ чтения — отказ загрузки. Ссылка — карточка потока из payload.

const STREAM = streamId(1);

const payloadOf = (days: number) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days,
});

const code = new StudyStalledNotificationCode();

describe('studyStalled — данные', () => {
  test('данные — дни из payload и название потока; чтение одно — getStream по streamId', async () => {
    const stub = new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

    const result = await code.load({
      payload: payloadOf(5),
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(ok({ days: 5, streamTitle: 'Поток 1' }));
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
  });
});

describe('studyStalled — ссылка', () => {
  test('карточка потока из payload', () => {
    expect(
      code.links({ days: 5, streamTitle: 'Поток 1' }, payloadOf(5)),
    ).toEqual([StreamCardScreenDef.at({ streamId: STREAM })]);
  });
});
