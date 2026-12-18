import { describe, expect, test } from 'bun:test';
import { SchoolHubScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { APPLICANT, PARTICIPANT } from '../streams-group-world.test-kit';
import { GroupJoinDeclinedNotificationCode } from './group-join-declined.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления подавшему «Заявку в группу студентов не приняли» (событие
// `joinDeclined`): слово организатора — из payload как есть (экранирует и режет
// по лимиту транспорт), без слова — данных без `note`. Ссылка — «Школа»
// (`schoolHub`): посмотреть школу можно и без группы. Получатель — подавший из
// payload (`userId`), его выбирает манифест. Тексты — снимки примеров.

const base = { participantId: PARTICIPANT, userId: APPLICANT } as const;

const code = new GroupJoinDeclinedNotificationCode();

describe('groupJoinDeclined — данные', () => {
  test('слово организатора — из payload без изменений', async () => {
    const payload = { ...base, note: 'Набор в январе' };

    const stub = new ReadStub();

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(ok({ note: 'Набор в январе' }));
    expect(stub.calls).toEqual([]);
  });

  test('слова нет — данные без поля note', async () => {
    const result = await code.load(
      new ReadStub().notificationContext({ place: PLACE, payload: base }),
    );

    expect(result).toStrictEqual(ok({}));
  });
});

describe('groupJoinDeclined — ссылка', () => {
  test('одна ссылка — хаб школы', () => {
    expect(code.links(undefined, base)).toEqual([SchoolHubScreenDef.at({})]);
  });
});
