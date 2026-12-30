import { beforeEach, describe, expect, it } from 'bun:test';
import {
  type ListPersonReviewsUcDef,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import {
  ListPersonAnswersUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  ListStreamCardsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { type Identified, type InputOf, ok, UserCaller } from 'dmg-core';
import {
  expectErr,
  expectOk,
  StubFacade,
  TEST_TRACE,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { polisOf, reviewDeps } from '../../peer-review.fixture';
import { MENTOR, STREAM, SUBJECT, silent } from '../round-mark.fixture';
import { ListPersonReviewsUc } from './list-person-reviews.uc';
import { saidAbout, streamCard } from './school-reviews.fixture';

// Где ищем и что спрашиваем у polis; какими словами отзыв — в тестах `SchoolReviewsDqs`.

let polis: StubFacade<typeof QuestionnairesModuleDef>;
let streams: StubFacade<typeof StreamModuleDef>;
let cards: ReturnType<typeof streamCard>[];

beforeEach(() => {
  cards = [streamCard(STREAM, 1)];
  streams = new StubFacade(StreamModuleDef).answer(ListStreamCardsUcDef, () =>
    ok(cards),
  );
  polis = new StubFacade(QuestionnairesModuleDef).answer(
    ListPersonAnswersUcDef,
    () => ok({ items: [saidAbout(SUBJECT)], total: 12, next: 10 }),
  );
});

const run = (input: Partial<InputOf<typeof ListPersonReviewsUcDef>> = {}) =>
  new ListPersonReviewsUc(
    reviewDeps({ app: testAppContext().app, facades: [polis, streams] }),
    PeerReviewModuleDef,
  ).handle(
    { userId: SUBJECT, ...input },
    new UserCaller<Identified>({ uuid: MENTOR }),
    TEST_TRACE,
  );
const asked = () =>
  polis.received[0]?.input as InputOf<typeof ListPersonAnswersUcDef>;

describe('ListPersonReviewsUc', () => {
  it('ищет в полисах потоков школы, в любой роли; отдаёт страницу', async () => {
    const answer = expectOk(await run());

    expect(asked()).toEqual({
      ...{ personIds: [SUBJECT], polisIds: [polisOf(STREAM)] },
      ...{ asCodes: ['student', 'mentor', 'classmate'], limit: 10 },
    });
    expect(answer).toMatchObject({ total: 12, next: 10, skipped: 0 });
    expect(answer.reviews).toMatchObject([
      { streamTitle: 'Поток', text: 'Молодец', authorId: MENTOR },
    ]);
  });

  it('роль и страница — из вопроса', async () => {
    await run({ as: 'mentor', offset: 10 });

    expect(asked()).toMatchObject({ asCodes: ['mentor'], offset: 10 });
  });

  it('потоков больше ста — ищет в ста последних и говорит, сколько пропустил', async () => {
    cards = Array.from({ length: 103 }, (_, i) =>
      streamCard(testUuid(`поток ${i}`), i),
    );

    expect(expectOk(await run()).skipped).toBe(3);

    const { polisIds = [] } = asked();
    expect(polisIds).toHaveLength(100);
    expect(polisIds).toContain(polisOf(testUuid('поток 102')));
    expect(polisIds).not.toContain(polisOf(testUuid('поток 2')));
  });

  it('потоков нет — отзывов нет, polis не спрошен: пустой отбор значил бы «везде»', async () => {
    cards = [];

    expect(expectOk(await run())).toEqual({
      ...{ reviews: [], total: 0, skipped: 0 },
    });
    expect(polis.received).toEqual([]);
  });

  it('polis молчит — отказ, а не «отзывов нет»', async () => {
    polis.answer(ListPersonAnswersUcDef, silent);

    expectErr(await run(), 'SERVICE_UNAVAILABLE');
  });
});
