import { beforeEach, describe, expect, it } from 'bun:test';
import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import { WishModuleDef } from '@o-scl/domain/wish';
import { CoreErrors, ok } from 'dmg-core';
import { expectErr, expectOk, TEST_TRACE, testUuid } from 'dmg-core/testing';
import {
  ASKED,
  asPerson,
  COURSE,
  CourseAnketaWorld,
  progress,
  SILENT,
} from '../course-anketa.fixture';
import { GetOpenCourseQuestionnaireUc } from './get-open-course-questionnaire.uc';

let world: CourseAnketaWorld;

beforeEach(() => {
  world = new CourseAnketaWorld();
});

const get = () =>
  new GetOpenCourseQuestionnaireUc(world.deps(), WishModuleDef).handle(
    { courseId: COURSE },
    asPerson,
    TEST_TRACE,
  );

describe('GetOpenCourseQuestionnaireUc', () => {
  it('своя среди чужих — она и сколько осталось', async () => {
    const other = { personId: testUuid('другой'), left: 5 };
    const items = [
      progress({ roundId: testUuid('чужой круг') }, other),
      progress(),
    ];
    world.polis.answer(ListRoundProgressUcDef, () => ok({ items }));

    expect(expectOk(await get())).toEqual({
      questionnaire: { questionnaireId: ASKED, left: 2 },
    });
  });

  it('открытой нет — пусто', async () => {
    world.polis.answer(ListRoundProgressUcDef, () => ok({ items: [] }));

    expect(expectOk(await get())).toEqual({});
  });

  it('polis молчит — отказ, а не «анкеты нет»', async () => {
    world.polis.answer(ListRoundProgressUcDef, SILENT);

    expectErr(await get(), CoreErrors.SERVICE_UNAVAILABLE.code);
  });
});
