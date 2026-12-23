import { describe, expect, it } from 'bun:test';
import { toJsonSchema } from 'dmg-core';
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

/** Схемы операции: вход, выход и `payload` каждой её ошибки. */
const schemasOf = (uc: (typeof UserModuleDef.useCases)[number]) => {
  const { input, output } = uc.normalize();
  const errors = uc.errors.map((error) => toJsonSchema(error.payload));
  return { input, output, errors };
};

/** Операции, у которых поле есть на этой стороне, и кто их вызывает. */
const operationsWith = (field: string, side: Row['side']) =>
  Object.fromEntries(
    UserModuleDef.useCases
      .filter((uc) => mentions(schemasOf(uc)[side], field))
      .map((uc) => [uc.name, uc.callers]),
  );

/** Поле, сторона и операции, которым оно разрешено, с теми, кто их вызывает. */
type Row = {
  readonly title: string;
  readonly field: 'telegramId' | 'nick';
  readonly side: 'input' | 'output' | 'errors';
  readonly operations: Readonly<Record<string, readonly string[]>>;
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
    {
      title: 'номер в отказе — только тому, кто по номеру и искал',
      field: 'telegramId',
      side: 'errors',
      operations: { getUserByTelegramId: ['system'] },
    },
    {
      title: 'ника в отказах нет',
      field: 'nick',
      side: 'errors',
      operations: {},
    },
  ])('$title', ({ field, side, operations }) => {
    expect<Row['operations']>(operationsWith(field, side)).toEqual(operations);
  });
});
