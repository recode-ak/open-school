import { describe, expect, test } from 'bun:test';
import { type AnyUseCaseDef, F, toJsonSchema } from 'dmg-core';
import { OpenSchoolAgentManifest } from './open-school.agent';
import { OpenSchoolAppDef } from './open-school.app';

// Что открыто модели и что от неё скрыто — поимённо: новое чтение, закрытие
// или пометка меняет эти списки, и решать приходится глазами.

type Schema = Record<string, unknown>;

/** Свойства JSON Schema на любой глубине: имя и сама схема. */
const properties = (node: unknown): [string, Schema][] => {
  if (typeof node !== 'object' || node === null) return [];
  const { properties: own = {} } = node as { properties?: object };
  return [
    ...(Object.entries(own) as [string, Schema][]),
    ...Object.values(node).flatMap(properties),
  ];
};

/** `операция.поле` открытых чтений, чьё поле подходит. */
const fields = (
  side: 'input' | 'output',
  matches: (name: string, schema: Schema) => boolean,
) => [
  ...new Set(
    OpenSchoolAgentManifest.operations.flatMap((operation) =>
      properties(toJsonSchema(operation[side]))
        .filter(([name, schema]) => matches(name, schema))
        .map(([name]) => `${operation.name}.${name}`),
    ),
  ),
];

/** Признак `F.timestamp`: проверка целого, одна на все такие поля пакета. */
const [, MOMENT] = F.timestamp('').pipe;

/** Числовые поля valibot-схемы на любой глубине: имя, слова описаний, момент ли. */
const numbers = (
  node: unknown,
  name = '',
  words = '',
): { name: string; words: string; moment: boolean }[] => {
  if (typeof node !== 'object' || node === null) return [];
  const { type, pipe, entries } = node as {
    type?: string;
    pipe?: readonly { description?: string }[];
    entries?: object;
  };
  const own = pipe?.map((it) => it.description ?? '').join(' ') ?? '';
  const said = `${words} ${own}`.trim();
  if (type === 'number') {
    return [{ name, words: said, moment: !!pipe?.includes(MOMENT as never) }];
  }
  if (entries !== undefined) {
    return Object.entries(entries).flatMap(([key, it]) => numbers(it, key));
  }
  return Object.values(node).flatMap((it) => numbers(it, name, said));
};

describe('OpenSchoolAgentManifest: открытые чтения', () => {
  test('все чтения человека, кроме четырёх названных и своих у агента', () => {
    const open = new Set<AnyUseCaseDef>(OpenSchoolAgentManifest.operations);
    const readable = OpenSchoolAppDef.modules
      .filter(({ name }) => name !== 'agent')
      .flatMap(({ useCases }) => useCases as readonly AnyUseCaseDef[])
      .filter(
        ({ type, callers }) => type === 'query' && callers.includes('user'),
      );

    expect(
      readable.filter((def) => !open.has(def)).map(({ name }) => name),
    ).toEqual([
      'getStreamEnrollmentKey',
      'listStreams',
      'getGroupInvite',
      'getGroupRequestLink',
    ]);
    expect(open.size).toBe(52);
  });

  test('моменты — только F.timestamp; числа в миллисекундах — длительности', () => {
    const suspicious = OpenSchoolAgentManifest.operations.flatMap((operation) =>
      numbers(operation.output)
        .filter(
          ({ name, words, moment }) =>
            !moment &&
            (/(At|Date|Since|Until|Ms)$|^(since|until|at)$/.test(name) ||
              /^(Время|Момент)|(^|\s)(мс|UTC|миллисекунд)/.test(words)),
        )
        .map(({ name, words }) => [`${operation.name}.${name}`, words]),
    );

    expect(suspicious.map(([field]) => field)).toEqual([
      'getStudentProgress.studyMs',
      'getStudentHistory.studyMs',
    ]);
    for (const [, words] of suspicious) expect(words).toContain('миллисекунд');
  });
});

describe('OpenSchoolAgentManifest: скрытые поля', () => {
  test('помеченное скрывает пакет: личный ответ анкеты', () => {
    expect(
      fields('output', (_, it) => 'sensitive' in it || 'secret' in it),
    ).toEqual([
      'getQuestionnaire.answerCode',
      'getQuestionnaire.answerText',
      'getQuestionnairesByUser.answerCode',
      'getQuestionnairesByUser.answerText',
    ]);
  });

  test('номер Telegram не помечен — его скрывает набор инструментов сборки', () => {
    expect(fields('output', (name) => /telegram/i.test(name))).toEqual([
      'getUsersByIds.telegramId',
    ]);
  });

  test('свободная строка на входе помечена: слова вопроса не попадут в лог', () => {
    const free = fields('input', (_, { type, items, ...it }) => {
      const line = type === 'array' ? (items as Schema) : { type, ...it };
      return (
        line.type === 'string' &&
        !['format', 'enum', 'const', 'pattern'].some((key) => key in line)
      );
    });

    expect(free).toEqual([
      'listCourses.title',
      'listCourses.sort',
      'listModules.title',
      'listModules.tags',
      'listModules.sort',
      'listMyTasks.key',
    ]);
    expect(fields('input', (_, it) => 'sensitive' in it)).toEqual(free);
  });
});
