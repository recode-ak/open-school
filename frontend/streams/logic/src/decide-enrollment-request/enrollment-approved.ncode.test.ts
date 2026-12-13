import { describe, expect, test } from 'bun:test';
import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { StreamEntryNotice } from '../shared/stream-entry-notice';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { EnrollmentApprovedNotificationCode } from './enrollment-approved.ncode';

// Код уведомления студенту «Заявка принята» (событие `requestApproved`).
// Данные и ссылка — общая часть уведомлений о входе (`StreamEntryNotice`) по
// payload; её ветки (отказ чтения потока или ссылки в группу) —
// `shared/stream-entry-notice.test.ts`. Получатель — студент из payload
// (`userId`, Def). Тексты — снимки примеров.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: '00000000-0000-4000-8000-0000000a0101',
} as const;

const code = new EnrollmentApprovedNotificationCode();

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { status: 'active' })))
    .answer(GetGroupInviteUcDef, ok({ inviteUrl: 'https://t.me/+invite' }));

describe('enrollmentApproved — данные и ссылка', () => {
  test('load делегирует в StreamEntryNotice данные по payload события', async () => {
    const mine = stubOf();
    const helper = stubOf();

    expect(await code.load({ payload, read: mine.read })).toEqual(
      ok(await StreamEntryNotice.data(helper.read, payload)),
    );
  });

  test('отказ чтения потока — уведомление уходит без названия', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    expect(await code.load({ payload, read: stub.read })).toEqual(
      ok({ inviteUrl: 'https://t.me/+invite' }),
    );
  });

  test('ссылки — из StreamEntryNotice по payload', () => {
    expect(code.links(undefined, payload)).toEqual(
      StreamEntryNotice.links(payload),
    );
  });
});
