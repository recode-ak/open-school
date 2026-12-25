import { describe, expect, test } from 'bun:test';
import { toJsonSchema } from 'dmg-core';
import { OpenSchoolAgentManifest } from './open-school.agent';

// Скрытое от модели — поимённо: новое чтение или поле с номером Telegram
// меняет этот список, и решать приходится глазами.

/** Свойства схемы на любой глубине: имя и сама схема. */
const properties = (node: unknown): [string, Record<string, unknown>][] => {
  if (typeof node !== 'object' || node === null) return [];
  const { properties: own = {} } = node as { properties?: object };
  return [
    ...(Object.entries(own) as [string, Record<string, unknown>][]),
    ...Object.values(node).flatMap(properties),
  ];
};

/** `операция.поле` открытых чтений, чьё поле подходит. */
const fields = (
  matches: (name: string, schema: Record<string, unknown>) => boolean,
) => [
  ...new Set(
    OpenSchoolAgentManifest.operations.flatMap((operation) =>
      properties(toJsonSchema(operation.output))
        .filter(([name, schema]) => matches(name, schema))
        .map(([name]) => `${operation.name}.${name}`),
    ),
  ),
];

describe('OpenSchoolAgentManifest: скрытые поля открытых чтений', () => {
  test('помеченное скрывает пакет', () => {
    expect(
      fields((_, schema) => 'sensitive' in schema || 'secret' in schema),
    ).toEqual([]);
  });

  test('номер Telegram не помечен — его скрывает набор инструментов сборки', () => {
    expect(fields((name) => /telegram/i.test(name))).toEqual([
      'getUsersByIds.telegramId',
    ]);
  });
});
