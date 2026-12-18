import { describe, expect, test } from 'bun:test';
import { GetGroupRequestLinkUcDef } from '@o-scl/domain/stream/contract';
import { SchoolHubScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { OUTSIDER_ONE } from '../streams-group-world.test-kit';
import { GroupOutsiderExcludedNotificationCode } from './group-outsider-excluded.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления исключённому «Ты больше не в группе студентов» (событие
// `outsiderExcluded`): слово организатора — из payload как есть (режет по
// лимиту и экранирует транспорт), без слова — данных без `note`. Ссылку
// «попроситься обратно» читает `getGroupRequestLink` от имени получателя;
// пусто или отказ чтения — данные без `requestUrl`, уведомление уходит.
// Ссылка-адрес — «Школа» (`schoolHub`). Получатель — исключённый из payload
// (`userId`), его выбирает манифест. Тексты — снимки примеров.

const base = {
  participantId: OUTSIDER_ONE.participantId,
  userId: OUTSIDER_ONE.userId,
} as const;

const URL = 'https://t.me/+schoolStudentsInvite';

const code = new GroupOutsiderExcludedNotificationCode();

describe('groupOutsiderExcluded — данные', () => {
  test('слово — из payload без изменений, ссылка — из getGroupRequestLink; чтение пустым входом, от имени получателя', async () => {
    const payload = { ...base, note: 'Поток закончился в мае' };
    const stub = new ReadStub().answer(
      GetGroupRequestLinkUcDef,
      ok({ requestUrl: URL }),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ note: 'Поток закончился в мае', requestUrl: URL }),
    );
    expect(stub.calls).toEqual([{ uc: 'getGroupRequestLink', input: {} }]);
  });

  test('слова нет — данные без note, ссылка на месте', async () => {
    const stub = new ReadStub().answer(
      GetGroupRequestLinkUcDef,
      ok({ requestUrl: URL }),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: base }),
    );

    expect(result).toStrictEqual(ok({ requestUrl: URL }));
  });

  test('ответ без ссылки — данные без requestUrl, уведомление уходит', async () => {
    const stub = new ReadStub().answer(GetGroupRequestLinkUcDef, ok({}));

    const result = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: { ...base, note: 'Слово' },
      }),
    );

    expect(result).toStrictEqual(ok({ note: 'Слово' }));
  });

  test('чтение отказало — данные без requestUrl, а не отказ уведомления', async () => {
    const stub = new ReadStub().answer(
      GetGroupRequestLinkUcDef,
      err(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: base }),
    );

    expect(result).toStrictEqual(ok({}));
  });
});

describe('groupOutsiderExcluded — ссылка', () => {
  test('одна ссылка — хаб школы', () => {
    expect(code.links(undefined, base)).toEqual([SchoolHubScreenDef.at({})]);
  });
});
