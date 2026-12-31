import { beforeEach, describe, expect, it } from 'bun:test';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review';
import {
  CloseRoundUcDef,
  QuestionnairesModuleDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import {
  expectErr,
  expectOk,
  StubFacade,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { reviewDeps, roundIdsOf } from '../../peer-review.fixture';
import {
  delivered,
  RECORD,
  STREAM,
  SUBJECT,
  silent,
} from '../round-mark.fixture';
import { CloseLeftRoundEr } from './close-left-round.er';

// Возврат → закрыть круг «ушёл». Исходы закрытия — тесты `RoundClosing`.

const WHO = { studentId: RECORD, userId: SUBJECT, streamId: STREAM };
const LEFT = roundIdsOf({
  ...{ scopeId: STREAM, subjectId: SUBJECT, fateKind: 'left' },
}).roundId;

const reinstated = () => delivered(StudentEvents.reinstated.make(WHO));
const enrolled = () =>
  delivered(
    StudentEvents.enrolled.make({ ...WHO, moduleId: testUuid('модуль') }),
  );

let ctx: ReturnType<typeof testAppContext>;
let polis: StubFacade<typeof QuestionnairesModuleDef>;

const closed = () => polis.received.map(({ input }) => input);
const make = () =>
  new CloseLeftRoundEr(
    reviewDeps({ app: ctx.app, facades: [polis] }),
    PeerReviewModuleDef,
  );

beforeEach(() => {
  ctx = testAppContext();
  polis = new StubFacade(QuestionnairesModuleDef).answer(CloseRoundUcDef, () =>
    ok({ closed: true }),
  );
});

describe('CloseLeftRoundEr', () => {
  it('ментор вернул — круг «ушёл» закрыт', async () => {
    expectOk(await make().handle(reinstated()));

    expect(closed()).toMatchObject([{ roundId: LEFT }]);
  });

  it('записался снова в наборе — тоже', async () => {
    expectOk(await make().handle(enrolled()));

    expect(closed()).toMatchObject([{ roundId: LEFT }]);
  });

  it('новая запись: круга об уходе нет — успех', async () => {
    polis.answer(CloseRoundUcDef, () =>
      RoundErrors.NOT_FOUND.err({ roundId: LEFT }),
    );

    expectOk(await make().handle(enrolled()));
  });

  it('polis молчит — отказ: весть повторят, дальше догонит задание', async () => {
    polis.answer(CloseRoundUcDef, () => silent());

    expectErr(await make().handle(reinstated()), 'SERVICE_UNAVAILABLE');
  });
});
