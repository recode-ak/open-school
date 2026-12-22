import { describe, expect, it } from 'bun:test';
import { UserModuleDef } from '../user.module';

// Номер и ник Telegram наружу: через какие операции и кому. Тест, а не снимок
// `docs/state/`: вложенные поля там свёрнуты — номера в `addresses` и ника в
// `nicks` не видно. Новая строка — новый путь к контакту человека: сначала
// решить, кому он открыт (`callers`).

/** Есть ли поле в схеме — на любой глубине: в списках, вложенных объектах, вариантах. */
const mentions = (schema: unknown, field: string): boolean => {
  if (typeof schema !== 'object' || schema === null) return false;
  if ('properties' in schema && Object.hasOwn(Object(schema.properties), field))
    return true;
  return Object.values(schema).some((part) => mentions(part, field));
};

/** Операции, у которых поле есть на этой стороне, и кто их вызывает. */
const operationsWith = (field: string, side: 'input' | 'output') =>
  Object.fromEntries(
    UserModuleDef.useCases
      .map((uc) => uc.normalize())
      .filter((uc) => mentions(uc[side], field))
      .map((uc) => [uc.name, uc.callers]),
  );

/** Поле, сторона и операции, которым оно разрешено, с теми, кто их вызывает. */
type Row = {
  readonly title: string;
  readonly field: 'telegramId' | 'nick';
  readonly side: 'input' | 'output';
  readonly operations: ReturnType<typeof operationsWith>;
};

describe('Telegram наружу', () => {
  it.each<Row>([
    {
      title: 'номер в ответе — только системе, для адресов уведомлений',
      field: 'telegramId',
      side: 'output',
      operations: { getTelegramAddresses: ['system'] },
    },
    {
      title: 'ник в ответе — человеку отдельной операцией и системе при входе',
      field: 'nick',
      side: 'output',
      operations: {
        getTelegramNicks: ['user'],
        getUserByTelegramId: ['system'],
      },
    },
    {
      title: 'по номеру ищет только система',
      field: 'telegramId',
      side: 'input',
      operations: {
        getUserByTelegramId: ['system'],
        registerByTelegram: ['system'],
      },
    },
  ])('$title', ({ field, side, operations }) => {
    expect(operationsWith(field, side)).toEqual(operations);
  });
});
