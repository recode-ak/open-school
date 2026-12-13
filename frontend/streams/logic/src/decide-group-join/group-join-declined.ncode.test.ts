import { describe, expect, test } from 'bun:test';
import { SchoolHubScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { APPLICANT, PARTICIPANT } from '../streams-group-world.test-kit';
import { GroupJoinDeclinedNotificationCode } from './group-join-declined.ncode';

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

    const result = await code.load({
      payload,
      read: stub.read,
      plugs: stub.plugs,
    });

    expect(result).toStrictEqual(ok({ note: 'Набор в январе' }));
    expect(stub.calls).toEqual([]);
  });

  test('слова нет — данные без поля note', async () => {
    const empty = new ReadStub();
    const result = await code.load({
      payload: base,
      read: empty.read,
      plugs: empty.plugs,
    });

    expect(result).toStrictEqual(ok({}));
  });
});

describe('groupJoinDeclined — ссылка', () => {
  test('одна ссылка — хаб школы', () => {
    expect(code.links(undefined, base)).toEqual([SchoolHubScreenDef.at({})]);
  });
});
