import { describe, expect, test } from 'bun:test';
import { GetGroupInviteUcDef } from '@o-scl/domain/stream/contract';
import {
  GroupJoinApprovedNotificationDef,
  OpenSchoolUiSetDef,
} from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { NotificationRecipients, ReadStub } from 'dmg-ui/testing';
import { APPLICANT, PARTICIPANT } from '../streams-group-world.test-kit';
import { GroupJoinApprovedNotificationCode } from './group-join-approved.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления подавшему «Тебя приняли в группу студентов» (событие
// `joinApproved`, в котором есть `userId`): ссылка школы на группу — из
// `getGroupInvite` от имени получателя (ссылку отдаёт только тому, у кого есть
// основание; одобренная организатором заявка — основание). Пусто или отказ
// чтения — данные без `inviteUrl`, уведомление уходит. Ссылка —
// кнопкой «Войти в группу» (действие-ссылка по `inviteUrl`). Тексты —
// снимки примеров. Кому уведомление не уходит (одобренному по основанию, в том
// числе повторной заявкой после решения организатора) — доставка по `userId`
// события, а не по `by`: проверяет `NotificationRecipients` ниже.

const payload = {
  participantId: PARTICIPANT,
  by: 'organizer',
  userId: APPLICANT,
} as const;

const URL = 'https://t.me/+schoolStudentsInvite';

const code = new GroupJoinApprovedNotificationCode();

describe('groupJoinApproved — данные', () => {
  test('ссылка — из getGroupInvite без изменений; чтение — пустым входом, от имени получателя', async () => {
    const stub = new ReadStub().answer(
      GetGroupInviteUcDef,
      ok({ inviteUrl: URL }),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(ok({ inviteUrl: URL }));
    expect(stub.calls).toEqual([{ uc: 'getGroupInvite', input: {} }]);
  });

  test('ответ без ссылки — данные без inviteUrl, уведомление уходит', async () => {
    const stub = new ReadStub().answer(GetGroupInviteUcDef, ok({}));

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(ok({}));
  });

  test('чтение отказало — данные без inviteUrl, а не отказ уведомления', async () => {
    const stub = new ReadStub().answer(
      GetGroupInviteUcDef,
      err(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(ok({}));
  });
});

describe('groupJoinApproved — получатели', () => {
  const recipients = new NotificationRecipients({ set: OpenSchoolUiSetDef });
  const withoutUser = { participantId: PARTICIPANT, by: 'basis' } as const;

  test('решение организатора (в событии есть userId) — «приняли» уходит подавшему', async () => {
    const result = await recipients.of(
      GroupJoinApprovedNotificationDef,
      payload,
    );

    expect(result).toStrictEqual(ok([APPLICANT]));
  });

  test('заявка с основанием (userId в событии нет) — «приняли» не уходит никому', async () => {
    const result = await recipients.of(
      GroupJoinApprovedNotificationDef,
      withoutUser,
    );

    expect(result).toStrictEqual(ok([]));
  });
});
