import { beforeEach, describe, expect, it } from 'bun:test';
import {
  AnswerErrors,
  CloseRoundUcDef,
  GetMyAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  WishErrors,
  WishModuleDef,
} from '@o-scl/domain/wish';
import { CoreErrors, ok } from 'dmg-core';
import { expectErr, expectOk, TEST_TRACE } from 'dmg-core/testing';
import {
  ASKED,
  asPerson,
  CourseAnketaWorld,
  mine,
  NOW,
  REVIEW,
  ROUND,
  SILENT,
  wish,
} from '../course-anketa.fixture';
import { AbandonCourseQuestionnaireUc } from './abandon-course-questionnaire.uc';

let world: CourseAnketaWorld;

beforeEach(() => {
  world = new CourseAnketaWorld();
  world.polis
    .answer(GetMyAnswerUcDef, () => ok(mine()))
    .answer(CloseRoundUcDef, () => ok({ closed: true }));
  world.wishes.seed(wish('pending', { roundId: ROUND }));
});

const abandon = () =>
  new AbandonCourseQuestionnaireUc(world.deps(), WishModuleDef).handle(
    { questionnaireId: ASKED },
    asPerson,
    TEST_TRACE,
  );
const endedBy = (by: 'all' | 'app') => mine({ closed: { by, at: NOW } });
/** Первое чтение застало круг открытым, следующее — уже кончившимся. */
const endsMeanwhile = (by: 'all' | 'app') => {
  const answers = [mine()];
  world.polis
    .answer(GetMyAnswerUcDef, () => ok(answers.shift() ?? endedBy(by)))
    .answer(CloseRoundUcDef, () => ok({ closed: false }));
};

describe('AbandonCourseQuestionnaireUc', () => {
  it('круг закрыт приложением, желание снято, событий нет', async () => {
    expect(expectOk(await abandon())).toEqual({});

    expect(await world.statuses()).toEqual(['abandoned']);
    expect(world.events()).toEqual([]);
    expect(world.polis.received.at(-1)).toMatchObject({
      def: { name: 'closeRound' },
      input: { roundId: ROUND, reason: 'Анкету прервали' },
    });
    expect(world.taskTurns.taken).toEqual([COURSE_ROUND_TURN]);
  });

  it('круг прервали раньше, а желание ждёт — снято, круг не трогают', async () => {
    world.polis.answer(GetMyAnswerUcDef, () => ok(endedBy('app')));
    expectOk(await abandon());

    expect(await world.statuses()).toEqual(['abandoned']);
    expect(world.asked()).toEqual(['getMyAnswer']);
  });

  it('прервали в ту же минуту — снято', async () => {
    endsMeanwhile('app');
    expectOk(await abandon());

    expect(await world.statuses()).toEqual(['abandoned']);
  });

  it('закончили в ту же минуту — отказ, желание не снято', async () => {
    endsMeanwhile('all');

    expectErr(await abandon(), WishErrors.NOT_ABANDONABLE.code);
    expect(await world.statuses()).toEqual(['pending']);
  });

  it('анкета закончена — отказ, круг не трогают', async () => {
    world.polis.answer(GetMyAnswerUcDef, () => ok(endedBy('all')));

    expectErr(await abandon(), WishErrors.NOT_ABANDONABLE.code);
    expect(world.asked()).toEqual(['getMyAnswer']);
  });

  it('чужая строка и свой отзыв — один отказ, круг не закрыт', async () => {
    world.polis.answer(GetMyAnswerUcDef, () => AnswerErrors.NOT_ASKED.err());
    expectErr(await abandon(), AnswerErrors.NOT_ASKED.code);

    world.polis.answer(GetMyAnswerUcDef, () => ok(mine({ occasion: REVIEW })));
    expectErr(await abandon(), AnswerErrors.NOT_ASKED.code);

    expect(world.asked()).toEqual(['getMyAnswer', 'getMyAnswer']);
  });

  it('polis молчит — отказ, желание ждёт', async () => {
    world.polis.answer(CloseRoundUcDef, SILENT);

    expectErr(await abandon(), CoreErrors.SERVICE_UNAVAILABLE.code);
    expect(await world.statuses()).toEqual(['pending']);
  });
});
