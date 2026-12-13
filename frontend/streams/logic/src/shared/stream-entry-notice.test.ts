import { describe, expect, test } from 'bun:test';
import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { StudyHubScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { streamId, streamOf } from '../streams-world.test-kit';
import { StreamEntryNotice } from './stream-entry-notice';

// Общая часть уведомлений студенту о входе в поток (заявка принята, возврат):
// название потока и ссылка в группу читаются от имени студента (`getStream`
// по `streamId` события, `getGroupInvite` пустым входом). Отказ любого
// чтения не отменяет уведомление — поля нет. Ссылка — «Моя учёба» с записью
// этого потока. Коды уведомлений проверяют только делегирование сюда.

const STREAM = streamId(1);
const URL = 'https://t.me/+schoolStudentsInvite';

const payload = { streamId: STREAM } as const;

const refused = CoreErrors.ACCESS_DENIED.make({
  rule: 'allowAll',
  denyMessage: 'Нет',
});

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { status: 'active' })))
    .answer(GetGroupInviteUcDef, ok({ inviteUrl: URL }));

describe('StreamEntryNotice — данные', () => {
  test('название потока — из getStream по streamId, ссылка в группу — из getGroupInvite пустым входом', async () => {
    const stub = stubOf();

    const data = await StreamEntryNotice.data(stub.read, payload);

    expect(data).toStrictEqual({ streamTitle: 'Поток 1', inviteUrl: URL });
    expect(stub.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
    expect(stub.calls).toContainEqual({ uc: 'getGroupInvite', input: {} });
  });

  test('отказ getStream — данные без названия, ссылка в группу остаётся', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    const data = await StreamEntryNotice.data(stub.read, payload);

    expect(data).toStrictEqual({ inviteUrl: URL });
  });

  test.each([
    ['ответ без ссылки', ok({})],
    ['отказ чтения', err(refused)],
  ] as const)(
    'getGroupInvite: %s — данные без inviteUrl',
    async (_, answer) => {
      const stub = stubOf().answer(GetGroupInviteUcDef, answer);

      const data = await StreamEntryNotice.data(stub.read, payload);

      expect(data).toStrictEqual({ streamTitle: 'Поток 1' });
    },
  );
});

describe('StreamEntryNotice — ссылка', () => {
  test('одна ссылка — «Моя учёба» с записью потока из payload', () => {
    expect(StreamEntryNotice.links(payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
