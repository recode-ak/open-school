import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CourseErrors,
  CourseModuleDef,
  GetCourseUcDef,
} from '@o-scl/domain/course/contract';
import { StudentAr } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, testUuid } from 'dmg-core/testing';
import { GetCourseOutcomesUc } from './get-course-outcomes.uc';
import {
  anonymous,
  MENTOR_ID,
  MODULE,
  makeEnv,
  REQ,
  STUDENT_1,
  state,
  walking,
} from './stream-uc.fixture';

// Проводка: курс — через фасад `course`, записи — одной выборкой и только
// законченных потоков курса. Что считать, проверяет `course-outcomes.dqs.test.ts`.

const COURSE = testUuid('course');
const DONE = testUuid('stream:done');
const LIVE = testUuid('stream:live');

const courses = (found = true) =>
  new StubFacade(CourseModuleDef).answer(GetCourseUcDef, ({ courseId }) =>
    found
      ? ok({
          uuid: COURSE,
          title: 'Курс',
          description: 'Описание курса',
          authorId: MENTOR_ID,
          status: 'published' as const,
          moduleIds: [MODULE],
          stages: [],
          createdAt: 1,
          updatedAt: 1,
          version: 0,
        })
      : CourseErrors.NOT_FOUND.err({ courseId }),
  );

let env: ReturnType<typeof makeEnv>;
/** Потоки, чьи записи спросили. */
let asked: (readonly string[])[];
beforeEach(() => {
  env = makeEnv();
  asked = [];
  env.answerWith(
    state('completed', { uuid: DONE }),
    state('active', { uuid: LIVE }),
  );
  env.students.findByStreams = async (ids) => {
    asked.push(ids);
    return [
      StudentAr.restore({
        ...walking(STUDENT_1, testUuid('step'), []),
        streamId: DONE,
        status: 'advanced',
      }),
    ];
  };
});

const ask = (course = courses()) =>
  new GetCourseOutcomesUc(
    { ...env.deps, facades: new ModuleFacades([course]) },
    StreamModuleDef,
  ).handle({ courseId: COURSE }, anonymous, REQ);

describe('GetCourseOutcomesUc', () => {
  it('гость: итоги по записям законченных потоков курса, идущий поток не спрошен', async () => {
    expect(expectOk(await ask())).toEqual({
      started: 1,
      passed: 1,
      notMastered: 0,
      unfinished: 0,
      noOutcome: 0,
      left: { total: 0, voluntary: 0, stopped: 0, unknown: 0 },
    });
    expect(asked).toEqual([[DONE]]);
  });

  it('курса нет — COURSE_NOT_FOUND, записи не читались', async () => {
    expectErr(await ask(courses(false)), 'COURSE_NOT_FOUND');
    expect(asked).toEqual([]);
  });
});
