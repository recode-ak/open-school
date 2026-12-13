import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GroupRequestScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  APPLICANT,
  APPLICANT_NAME,
  APPLICANT_NICK,
  PARTICIPANT,
} from '../streams-group-world.test-kit';
import { candidateProfile } from '../streams-world.test-kit';
import { GroupJoinRequestLingeringReminderNotificationCode } from './group-join-request-lingering-reminder.ncode';

// Код напоминания организаторам «Заявка в группу ждёт 3 дня» (событие
// `joinRequestLingered`): имя и ник подавшего — общий `GroupApplicant`, его
// ветки (без ника, без профиля, чужой профиль) держит
// `group-join-request.ncode.test.ts`; здесь — что код берёт подавшего из
// события и ставит ссылку на экран заявки. Получателей решает
// `listSchoolOrganizers` (e2e — доставка). Тексты — снимки примеров.

const payload = { participantId: PARTICIPANT, userId: APPLICANT } as const;

const code = new GroupJoinRequestLingeringReminderNotificationCode();

const profile = () => ({
  ...candidateProfile(),
  uuid: APPLICANT,
  name: APPLICANT_NAME,
});

describe('groupJoinRequestLingeringReminder — данные', () => {
  test('имя и ник — из профиля; читается getUsersByIds по userId подавшего', async () => {
    const stub = new ReadStub().answer(
      GetUsersByIdsUcDef,
      ok([{ ...profile(), nick: APPLICANT_NICK }]),
    );

    const result = await code.load({
      payload,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toEqual(ok({ name: APPLICANT_NAME, nick: APPLICANT_NICK }));
    expect(stub.calls).toEqual([
      { uc: 'getUsersByIds', input: { userIds: [APPLICANT] } },
    ]);
  });
});

describe('groupJoinRequestLingeringReminder — ссылка', () => {
  test('одна ссылка — экран заявки с участником из события', () => {
    expect(code.links(undefined, payload)).toEqual([
      GroupRequestScreenDef.at({ participantId: PARTICIPANT }),
    ]);
  });
});
