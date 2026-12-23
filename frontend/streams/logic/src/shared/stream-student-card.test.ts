import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { StreamCardScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_NAME,
  CANDIDATE_USER,
  candidateProfile,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StreamStudentCard } from './stream-student-card';

// Общая часть уведомлений о студенте потока (уход, запись, заявка): название потока и имя студента
// читаются от имени ментора по `streamId` и `userId` события, ссылка ведёт на
// карточку потока. Коды уведомлений проверяют только делегирование сюда.

const STREAM = streamId(1);

const payload = { streamId: STREAM, userId: CANDIDATE_USER } as const;

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetUsersByIdsUcDef, usersFound(candidateProfile()));

const sortedCalls = (stub: ReadStub) =>
  [...stub.calls].sort((a, b) => a.uc.localeCompare(b.uc));

describe('StreamStudentCard — данные', () => {
  test('имя ушедшего и название потока — из чтений; читаются getStream по streamId и getUsersByIds по userId', async () => {
    const stub = stubOf();

    const result = await StreamStudentCard.data(stub.read, payload);

    expect(result).toEqual(
      ok({ studentName: CANDIDATE_NAME, streamTitle: 'Поток 1' }),
    );
    expect(sortedCalls(stub)).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      { uc: 'getUsersByIds', input: { userIds: [CANDIDATE_USER] } },
    ]);
  });

  test('профиля нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, usersFound());

    const result = await StreamStudentCard.data(stub.read, payload);

    expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
  });

  test('сервис людей молчит — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(
      GetUsersByIdsUcDef,
      CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' }),
    );

    const result = await StreamStudentCard.data(stub.read, payload);

    expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
  });

  test('отказ getStream — отказ загрузки, уведомления нет', async () => {
    const refused = StreamErrors.NOT_FOUND.make({ streamId: STREAM });
    const stub = stubOf().answer(GetStreamUcDef, err(refused));

    const result = await StreamStudentCard.data(stub.read, payload);

    expect(result).toEqual(err(refused));
  });

  test('отказ getUsersByIds — отказ загрузки, уведомления нет', async () => {
    const refused = CoreErrors.ACCESS_DENIED.make({
      rule: 'allowAll',
      denyMessage: 'Нет',
    });
    const stub = stubOf().answer(GetUsersByIdsUcDef, err(refused));

    const result = await StreamStudentCard.data(stub.read, payload);

    expect(result).toEqual(err(refused));
  });
});

describe('StreamStudentCard — ссылка', () => {
  test('карточка потока из payload', () => {
    expect(StreamStudentCard.links(payload)).toEqual([
      StreamCardScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
