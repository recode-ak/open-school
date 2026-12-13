import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { StudyProgressScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_NAME,
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  candidateProfile,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { ProgramFinishedNotificationCode } from './program-finished.ncode';

// Код уведомления ментору «Студент прошёл программу»: название потока и имя
// студента читаются от имени ментора, больше данных нет. Нет профиля —
// данные без имени (представление пишет «Студент»). Получателя (ментора
// потока) выбирает `listStreamMentors`. Ссылка — прогресс студента, прошедшего
// программу, по записи из payload: оттуда ментор ставит итог.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
} as const;

const code = new ProgramFinishedNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1)))
    .answer(GetUsersByIdsUcDef, ok([candidateProfile()]));

/** Вызовы по имени UC: порядок чтений коду не навязываем. */
const sortedCalls = (stub: ReadStub) =>
  [...stub.calls].sort((a, b) => a.uc.localeCompare(b.uc));

describe('programFinished — данные', () => {
  test('имя студента и название потока — из чтений; вызовы — getStream по streamId и getUsersByIds по userId студента', async () => {
    const stub = stubOf();

    const result = await code.load({
      payload,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(
      ok({ studentName: CANDIDATE_NAME, streamTitle: 'Поток 1' }),
    );
    expect(sortedCalls(stub)).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      { uc: 'getUsersByIds', input: { userIds: [CANDIDATE_USER] } },
    ]);
  });

  test('профиля студента нет (пустой ответ) — данные без имени, уведомление уходит', async () => {
    const stub = stubOf().answer(GetUsersByIdsUcDef, ok([]));

    const result = await code.load({
      payload,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
  });
});

describe('programFinished — ссылка', () => {
  test('одна ссылка — прогресс студента по записи из payload', () => {
    const data = { studentName: CANDIDATE_NAME, streamTitle: 'Поток 1' };

    expect(code.links(data, payload)).toEqual([
      StudyProgressScreenDef.at({ studentId: CANDIDATE_RECORD }),
    ]);
  });
});
