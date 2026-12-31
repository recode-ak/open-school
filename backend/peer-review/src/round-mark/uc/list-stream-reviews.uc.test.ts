import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  ListPersonAnswersUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  type Identified,
  type InputOf,
  type OutputOf,
  ok,
  UserCaller,
} from 'dmg-core';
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
import { ListStreamReviewsUc } from './list-stream-reviews.uc';
import { saidAbout } from './school-reviews.fixture';

// О ком и где спрашиваем polis; какими словами отзыв — в тестах `SchoolReviewsDqs`.

type Members = NonNullable<OutputOf<typeof GetStreamMembersUcDef>>;

const student = (userId: string): Members['students'][number] => ({
  ...{ studentId: testUuid(`запись ${userId}`), userId, status: 'active' },
  ...{ neverStarted: false, inProgress: true },
});

let polis: StubFacade<typeof QuestionnairesModuleDef>;
let members: Members | undefined;

beforeEach(() => {
  members = {
    ...{ polisId: polisOf(STREAM), title: 'Поток', startDate: 1 },
    ...{ mentorId: MENTOR, students: [student(SUBJECT)] },
  };
  polis = new StubFacade(QuestionnairesModuleDef).answer(
    ListPersonAnswersUcDef,
    () => ok({ items: [saidAbout(SUBJECT)], total: 1 }),
  );
});

const run = (offset?: number) =>
  new ListStreamReviewsUc(
    reviewDeps({
      app: testAppContext().app,
      facades: [
        polis,
        new StubFacade(StreamModuleDef).answer(GetStreamMembersUcDef, () =>
          ok(members),
        ),
      ],
    }),
    PeerReviewModuleDef,
  ).handle(
    { streamId: STREAM, ...(offset !== undefined && { offset }) },
    new UserCaller<Identified>({ uuid: SUBJECT }),
    TEST_TRACE,
  );
const asked = () =>
  polis.received[0]?.input as InputOf<typeof ListPersonAnswersUcDef>;

describe('ListStreamReviewsUc', () => {
  it('спрашивает о менторе и студентах потока в его полисе', async () => {
    const answer = expectOk(await run(10));

    expect(asked()).toEqual({
      ...{ personIds: [MENTOR, SUBJECT], polisIds: [polisOf(STREAM)] },
      asCodes: ['student', 'mentor', 'classmate'],
      ...{ limit: 10, offset: 10 },
    });
    expect(answer).toMatchObject({ total: 1, skipped: 0 });
    expect(answer.reviews).toMatchObject([
      { streamTitle: 'Поток', text: 'Молодец', personId: SUBJECT },
    ]);
  });

  it('записавшихся больше ста — спрашивает о менторе и последних, пропуск называет', async () => {
    const people = Array.from({ length: 101 }, (_, i) => testUuid(`и ${i}`));
    if (members) members = { ...members, students: people.map(student) };

    expect(expectOk(await run()).skipped).toBe(2);

    const { personIds } = asked();
    expect(personIds).toHaveLength(100);
    expect(personIds).toContain(MENTOR);
    expect(personIds).not.toContain(people[1] as string);
  });

  it('потока нет — отказ, polis не спрошен', async () => {
    members = undefined;

    expectErr(await run(), 'STREAM_NOT_FOUND');
    expect(polis.received).toEqual([]);
  });

  it('polis молчит — отказ, а не «отзывов нет»', async () => {
    polis.answer(ListPersonAnswersUcDef, silent);

    expectErr(await run(), 'SERVICE_UNAVAILABLE');
  });
});
