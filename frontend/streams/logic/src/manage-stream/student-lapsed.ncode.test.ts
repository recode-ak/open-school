import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { StreamCardScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudentLapsedNotificationCode } from './student-lapsed.ncode';

// Код сообщения студенту «Ты перестал учиться…» (событие `abandoned`, адресат
// — `listAbandonmentRecipients`, только у записи платформы): название потока
// — от имени студента (отказ — без него). Ссылка — карточка потока.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  who: 'platform',
  cause: 'inactivity',
} as const;

const code = new StudentLapsedNotificationCode();

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ payload }));

describe('studentLapsed — данные и ссылка', () => {
  test('Н-3. поток — от имени студента; ссылка — карточка потока', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      ok(streamOf(1, { title: 'Поток 1' })),
    );

    expect(await load(stub)).toEqual(ok({ streamTitle: 'Поток 1' }));
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
    ]);
    expect(code.links(undefined, payload)).toEqual([
      StreamCardScreenDef.at({ streamId: STREAM }),
    ]);
  });

  test('Н-3. отказ чтения потока — данные без названия', async () => {
    const stub = new ReadStub().answer(
      GetStreamUcDef,
      err(CoreErrors.SERVER_INTERNAL.make()),
    );

    expect(await load(stub)).toEqual(ok({}));
  });
});
