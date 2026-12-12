import { describe, expect, test } from 'bun:test';
import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { StudyHubScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { EnrollmentApprovedNotificationCode } from './enrollment-approved.ncode';

// Код уведомления студенту «Заявка принята» (событие `requestApproved`):
// название потока — из `getStream` от имени студента. Получатель — сам
// студент из payload (`userId`). Ссылка — `streamEnrolled` этого потока: там
// «Войти в группу» и «Моя учёба». Ссылка в группу — из `getGroupInvite` от
// имени студента, пусто или отказ — без неё (кнопки нет). Тексты — снимки примеров.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  moduleId: '00000000-0000-4000-8000-0000000a0101',
} as const;

const code = new EnrollmentApprovedNotificationCode();

const URL = 'https://t.me/+schoolStudentsInvite';

describe('enrollmentApproved — данные', () => {
  test('название потока — из getStream по streamId из payload; ссылка в группу — из getGroupInvite пустым входом', async () => {
    const stub = new ReadStub()
      .answer(GetStreamUcDef, ok(streamOf(1, { status: 'active' })))
      .answer(GetGroupInviteUcDef, ok({ inviteUrl: URL }));

    const result = await code.load({ payload, read: stub.read });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', inviteUrl: URL }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
    expect(stub.calls).toContainEqual({ uc: 'getGroupInvite', input: {} });
  });

  test.each([
    ['ответ без ссылки', ok({})],
    [
      'отказ чтения',
      err(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    ],
  ] as const)(
    '%s — данные без inviteUrl, уведомление уходит',
    async (_, answer) => {
      const stub = new ReadStub()
        .answer(GetStreamUcDef, ok(streamOf(1, { status: 'active' })))
        .answer(GetGroupInviteUcDef, answer);

      const result = await code.load({ payload, read: stub.read });

      expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
    },
  );
});

describe('enrollmentApproved — ссылка', () => {
  test('одна ссылка — «Моя учёба» с записью этого потока из payload', () => {
    expect(code.links(undefined, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
