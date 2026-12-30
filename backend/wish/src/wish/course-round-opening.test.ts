import { beforeEach, describe, expect, it } from 'bun:test';
import type { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  CoreErrors,
  type InputOf,
  ok,
  type Result,
  type UseCaseErrorOf,
} from 'dmg-core';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import {
  ASKED,
  COURSE,
  NOW,
  PERSON,
  progress,
  ROUND,
  round,
  SILENT,
} from './course-anketa.fixture';
import { CourseRoundOpening } from './course-round-opening';

// Какой круг достанется «Хочу»: свой открытый, новый или следующий по номеру.
// Что в круге — в тестах `CourseRound`; настоящий polis — в тестах сборки.

const attempt = (n: number) => ({
  ...{ roundId: testUuid(`round:${n}`), askedId: testUuid(`asked:${n}`) },
});

/** Круги, которые в polis уже есть. */
let known: Map<string, 'open' | 'closed'>;
let items: ReturnType<typeof progress>[];
let opened: InputOf<typeof OpenRoundUcDef>[];
let refusal: Result<never, UseCaseErrorOf<typeof OpenRoundUcDef>> | undefined;

beforeEach(() => {
  known = new Map();
  items = [];
  opened = [];
  refusal = undefined;
});

const open = (pastWishes = 0) =>
  new CourseRoundOpening({
    progress: async () => ok({ items }),
    openRound: async (input) => {
      if (refusal) return refusal;
      opened.push(input);
      return ok({ opened: !known.has(input.roundId) });
    },
    getRound: async (roundId) =>
      ok(
        round(
          known.get(roundId) === 'closed' ? { by: 'app', at: NOW } : undefined,
        ),
      ),
    ...{ idsOf: ({ n }) => attempt(n), polisId: testUuid('polis') },
  }).open({
    ...{ personId: PERSON, courseId: COURSE, questions: [], pastWishes },
  });

describe('CourseRoundOpening', () => {
  it('первое желание — первая попытка, круг в полисе школы', async () => {
    expect(expectOk(await open())).toEqual(attempt(1));
    expect(opened).toMatchObject([
      { roundId: attempt(1).roundId, polisId: testUuid('polis') },
    ]);
  });

  it('желания уже были — номер за ними', async () => {
    expect(expectOk(await open(2))).toEqual(attempt(3));
  });

  it('своя анкета уже открыта — она, нового круга нет', async () => {
    items = [progress()];

    expect(expectOk(await open(2))).toEqual({
      ...{ roundId: ROUND, askedId: ASKED },
    });
    expect(opened).toEqual([]);
  });

  it('открыта чужая — своя новая', async () => {
    items = [progress({}, { personId: testUuid('другой') })];

    expect(expectOk(await open())).toEqual(attempt(1));
  });

  it('ответ об открытии потерян, круг есть — он же', async () => {
    known.set(attempt(1).roundId, 'open');

    expect(expectOk(await open())).toEqual(attempt(1));
  });

  it('круг попытки закрыт, желание тогда не записалось — следующий номер', async () => {
    known.set(attempt(1).roundId, 'closed');
    known.set(attempt(2).roundId, 'closed');

    expect(expectOk(await open())).toEqual(attempt(3));
  });

  it('закрыты все — отказ, а не вечный поиск', async () => {
    for (let n = 1; n < 100; n++) known.set(attempt(n).roundId, 'closed');

    expectErr(await open(), CoreErrors.SERVER_INTERNAL.code);
    expect(opened).toHaveLength(10);
  });

  it('polis отказал — его отказ', async () => {
    refusal = SILENT();

    expectErr(await open(), CoreErrors.SERVICE_UNAVAILABLE.code);
  });
});
