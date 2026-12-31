import { beforeEach, describe, expect, it } from 'bun:test';
import {
  DAY_MS,
  OpenMissedRoundsJobDef,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import {
  OpenRoundUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  ListStudyEndingsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testAppContext } from 'dmg-core/testing';
import { reviewDeps, roundIdsOf } from '../../peer-review.fixture';
import {
  membersOf,
  NOON,
  RECORD,
  STREAM,
  SUBJECT,
  silent,
} from '../round-mark.fixture';
import { OpenMissedRoundsJob } from './open-missed-rounds.job';

// Задание целиком: чем спрашивает и чем открывает. Кого и сколько раз — тесты
// `MissedRounds`.

let ctx: ReturnType<typeof testAppContext>;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let streams: StubFacade<typeof StreamModuleDef>;
let job: OpenMissedRoundsJob;

const asked = () => polis.received.map(({ input }) => input);
const warned = () => ctx.logs.filter(({ level }) => level === 'warn');
const run = async () =>
  expectOk(await job.handle(Trace.forJob(OpenMissedRoundsJobDef)));

beforeEach(() => {
  ctx = testAppContext({ at: NOON });
  polis = new StubFacade(QuestionnairesModuleDef).answer(OpenRoundUcDef, () =>
    ok({ opened: true }),
  );
  streams = new StubFacade(StreamModuleDef)
    .answer(GetStreamMembersUcDef, () => ok(membersOf('advanced')))
    .answer(ListStudyEndingsUcDef, () =>
      ok([
        {
          ...{ kind: 'completed', outcome: 'advanced', streamId: STREAM },
          ...{ userId: SUBJECT, studentId: RECORD },
        },
      ]),
    );
  job = new OpenMissedRoundsJob(
    reviewDeps({ app: ctx.app, facades: [polis, streams] }),
    PeerReviewModuleDef,
  );
});

describe('OpenMissedRoundsJob', () => {
  it('учёба кончилась за три дня, круга нет — открыт; второй прогон не переспрашивает', async () => {
    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(await run()).toEqual({ processed: 0, failed: 0 });

    const { roundId } = roundIdsOf({
      ...{ scopeId: STREAM, subjectId: SUBJECT, fateKind: 'completed' },
    });
    expect(asked()).toMatchObject([{ roundId }]);
    expect(
      streams.received.find(({ def }) => def === ListStudyEndingsUcDef)?.input,
    ).toEqual({ since: NOON - 3 * DAY_MS });
  });

  it('polis молчал, потом ответил — круг один, строка в журнале одна', async () => {
    polis.answer(OpenRoundUcDef, () => silent());
    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(warned()).toHaveLength(1);

    polis.answer(OpenRoundUcDef, () => ok({ opened: true }));
    expect(await run()).toEqual({ processed: 1, failed: 0 });
  });

  it('потока больше нет — одна строка в журнале на все прогоны', async () => {
    streams.answer(GetStreamMembersUcDef, () => ok(undefined));

    await run();
    await run();

    expect(asked()).toEqual([]);
    expect(warned()).toMatchObject([
      { meta: { scopeId: STREAM, subjectId: SUBJECT } },
    ]);
  });
});
