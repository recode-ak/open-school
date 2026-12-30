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
  test('все чтения человека, кроме названных и своих у агента', () => {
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
      'getCompletionHolds',
      'listStreams',
      'getOpenCourseQuestionnaire',
      // Прежние отзывы: уйдут вместе с операциями
      'getMyCampaigns',
      'getCampaignRecipients',
      'getReviewOccasions',
      'getWindowMiss',
      'getMyReview',
      'listReviewsAbout',
      'listScopeReviews',
      'listScopeFacts',
      'getPolis',
      'getParticipants',
      'listPersonParticipations',
      'listPolises',
      'getProject',
      'listProjects',
      'getTask',
      'listTasks',
      'listPersonTasks',
      'listAuthoredTasks',
      'listAppTasks',
      'getCurrent',
      'listNestedGoals',
      'listAwaitingGoals',
      'listReports',
      'listPersonReports',
      'getSummaryTime',
      'listDaySummaries',
      'listSummaryEntries',
      'getReportingMark',
      'getWeekTime',
      'listWeeks',
      'getMyAnswer',
      'getRound',
      'listRounds',
      'listPersonAnswers',
    ]);
    expect(open.size).toBe(49);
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
    const marked = OpenSchoolAgentManifest.operations.flatMap((operation) =>
      properties(toJsonSchema(operation.output))
        .filter(([, schema]) => 'sensitive' in schema || 'secret' in schema)
        .map(([name]) => `${operation.name}.${name}`),
    );
    expect([...new Set(marked)]).toEqual([
      'getQuestionnaire.answerCode',
      'getQuestionnaire.answerText',
      'getQuestionnairesByUser.answerCode',
      'getQuestionnairesByUser.answerText',
    ]);
  });
});
