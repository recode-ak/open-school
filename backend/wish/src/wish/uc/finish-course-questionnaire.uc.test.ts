import { beforeEach, describe, expect, it } from 'bun:test';
import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish';
import { ok } from 'dmg-core';
import { expectErr, expectOk, TEST_TRACE } from 'dmg-core/testing';
import {
  ASKED,
  asPerson,
  COURSE,
  CourseAnketaWorld,
  mine,
  NOW,
  OPENED,
  PERSON,
  REVIEW,
  ROUND,
  SILENT,
  wish,
} from '../course-anketa.fixture';
import { FinishCourseQuestionnaireUc } from './finish-course-questionnaire.uc';

let world: CourseAnketaWorld;

beforeEach(() => {
  world = new CourseAnketaWorld();
  world.polis
    .answer(GetMyAnswerUcDef, () => ok(mine()))
    .answer(FinishAnswerUcDef, () => ok({ roundClosed: true, answered: true }));
});

const finish = () =>
  new FinishCourseQuestionnaireUc(world.deps(), WishModuleDef).handle(
    { questionnaireId: ASKED },
    asPerson,
    TEST_TRACE,
  );
const CONFIRMED = {
  name: WishEvents.confirmed.name,
  payload: { userId: PERSON, courseId: COURSE },
};

describe('FinishCourseQuestionnaireUc', () => {
  it('анкета кончена от имени человека — его желание подтверждено', async () => {
    world.wishes.seed(wish('pending', { roundId: ROUND }));

    expect(expectOk(await finish())).toEqual({});

    expect(await world.statuses()).toEqual(['confirmed']);
    expect(world.events()).toEqual([CONFIRMED]);
    expect(
      world.polis.received.map(({ def, input, caller }) => [
        ...[def.name, input, caller.person()?.subject()?.uuid],
      ]),
    ).toEqual([
      ['getMyAnswer', { askedId: ASKED }, PERSON],
      ['finishAnswer', { askedId: ASKED }, PERSON],
    ]);
    // Весть об этом же круге ждёт, пока операция пишет
    expect(world.taskTurns.taken).toEqual([COURSE_ROUND_TURN]);
  });

  it('желание начато до переноса — круг в него вписан', async () => {
    world.wishes.seed(wish('pending'));
    expectOk(await finish());

    const [stored] = await world.wishes.findByUser(PERSON);
    expect(stored?.snapshot()).toMatchObject({
      ...{ status: 'confirmed', roundId: ROUND, updatedAt: NOW },
    });
  });

  it('повтор — успех, второго события нет', async () => {
    world.wishes.seed(wish('pending', { roundId: ROUND }));
    expectOk(await finish());
    world.polis.answer(GetMyAnswerUcDef, () =>
      ok(mine({ closed: { by: 'all', at: NOW } })),
    );
    expectOk(await finish());

    expect(world.events()).toEqual([CONFIRMED]);
  });

  it('«Готово» на прошлой анкете новое желание не подтверждает', async () => {
    world.polis.answer(GetMyAnswerUcDef, () =>
      ok(mine({ closed: { by: 'all', at: OPENED } })),
    );
    world.wishes.seed(
      wish('cancelled', { roundId: ROUND }),
      wish('pending', { createdAt: OPENED + 1 }),
    );
    expectOk(await finish());

    expect(await world.statuses()).toEqual(['cancelled', 'pending']);
  });

  it('polis отказал — его отказ, желание ждёт', async () => {
    world.wishes.seed(wish('pending', { roundId: ROUND }));
    for (const refuse of [
      () => AnswerErrors.NOT_WHOLE.err({ part: 'answers', question: 'goal' }),
      () => RoundErrors.CLOSED.err({ by: 'app', closedAt: NOW }),
      SILENT,
    ]) {
      world.polis.answer(FinishAnswerUcDef, refuse);
      expectErr(await finish(), refuse().error.code);
    }

    expect(await world.statuses()).toEqual(['pending']);
  });

  it('чужая строка и свой отзыв — один отказ, «Готово» в polis не ушло', async () => {
    world.polis.answer(GetMyAnswerUcDef, () => AnswerErrors.NOT_ASKED.err());
    expectErr(await finish(), AnswerErrors.NOT_ASKED.code);

    world.polis.answer(GetMyAnswerUcDef, () => ok(mine({ occasion: REVIEW })));
    expectErr(await finish(), AnswerErrors.NOT_ASKED.code);

    expect(world.asked()).toEqual(['getMyAnswer', 'getMyAnswer']);
  });
});
