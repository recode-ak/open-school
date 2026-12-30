import { beforeEach, describe, expect, it } from 'bun:test';
import {
  type CourseEnrollment,
  CourseModuleDef,
  GetCourseEnrollmentUcDef,
} from '@o-scl/domain/course/contract';
import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  ListRoundProgressUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  CreateCourseWishUcDef,
  findCoursePool,
  WishModuleDef,
  type WishState,
  type WishStatus,
} from '@o-scl/domain/wish';
import { coursePools } from '@o-scl/domain/wish/testing';
import { CoreErrors, type Identified, ok, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  type StubCall,
  StubFacade,
  TEST_TRACE,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { SCHOOL, wishDeps } from '../../wish.fixture';
import { progress, SILENT } from '../course-anketa.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { CreateCourseWishUc } from './create-course-wish.uc';

// Фасады курсов и polis — `StubFacade` по Def из домена (ARC-06: пакеты
// модулей друг друга не импортируют); случаи «не опубликован» и «без
// стартового модуля» сводятся к `enrollable: false` в `backend/course`. Какой
// круг выбран — в `course-round-opening.test.ts`, настоящий polis — в сборке.

const START_MODULE = '11111111-1111-4111-8111-111111111111';
const ACTOR_ID = crypto.randomUUID();
const ACTOR: Identified = { uuid: ACTOR_ID };
const asActor = new UserCaller<Identified>(ACTOR);

const plainCourseId = crypto.randomUUID();
const pooledCourseId = Object.keys(coursePools)[0]!;

let wishes: WishRepoFake;
let course: StubFacade<typeof CourseModuleDef>;
let polis: StubFacade<typeof QuestionnairesModuleDef>;
let taskTurns: TaskTurnsFake;

/** Ответ модуля курсов на запрос о записи. */
const enrollment = (answer: CourseEnrollment) =>
  course.answer(GetCourseEnrollmentUcDef, () => ok(answer));

beforeEach(() => {
  wishes = new WishRepoFake();
  wishes.findAllByUserAndTarget = async () => [];
  course = new StubFacade(CourseModuleDef);
  enrollment({ enrollable: true, startModuleId: START_MODULE });
  polis = new StubFacade(QuestionnairesModuleDef)
    .answer(ListRoundProgressUcDef, () => ok({ items: [] }))
    .answer(OpenRoundUcDef, () => ok({ opened: true }));
  taskTurns = new TaskTurnsFake();
});

/** Что получил фасад: от какой операции, от чьего имени и с каким входом. */
const received = (facade: { readonly received: readonly StubCall[] }) =>
  facade.received.map(({ caller, input }) => ({
    from: caller.from.name,
    person: caller.person(),
    input,
  }));

function makeUc() {
  const { app } = testAppContext();
  const facades = new ModuleFacades([course, polis]);
  return new CreateCourseWishUc(
    wishDeps({ app, facades, wishes, taskTurns }),
    WishModuleDef,
  );
}

/**
 * Уже записанное желание актора — запись в памяти, как от прежних сессий;
 * выборка по цели отдаёт его (тест, где цель запроса другая, сбрасывает ответ).
 */
function seed(courseId: string, status: WishStatus): void {
  const at = Date.UTC(2026, 0, 1, 10);
  const state: WishState = {
    uuid: crypto.randomUUID(),
    userId: ACTOR_ID,
    target: { kind: 'course', courseId },
    status,
    createdAt: at,
    updatedAt: at,
    version: 0,
  };
  wishes.seed(state);
  wishes.findAllByUserAndTarget = async () => [
    wishes.restoredOrThrow(state.uuid),
  ];
}

/** Желания актора на курс — то, что реально записано. */
async function storedFor(courseId: string) {
  const found = await wishes.findByUser(ACTOR_ID);
  return found
    .map((wish) => wish.snapshot())
    .filter(
      (s) => s.target.kind === 'course' && s.target.courseId === courseId,
    );
}

describe('CreateCourseWishUc', () => {
  describe('курс без пула — мгновенная фиксация', () => {
    it('создаёт expressed-желание, outcome instant, анкета не вызвана', async () => {
      const res = await makeUc().handle(
        { courseId: plainCourseId },
        asActor,
        TEST_TRACE,
      );

      expect(expectOk(res)).toStrictEqual({ outcome: 'instant' });
      const stored = await storedFor(plainCourseId);
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        userId: ACTOR_ID,
        target: { kind: 'course', courseId: plainCourseId },
        status: 'expressed',
      });
      expect(polis.received).toEqual([]);
    });
  });

  describe('курс с пулом — анкетная ветка', () => {
    const wishCourse = () =>
      makeUc().handle({ courseId: pooledCourseId }, asActor, TEST_TRACE);

    it('открывает круг в полисе школы и пишет желание, которое его ждёт', async () => {
      expect(expectOk(await wishCourse())).toStrictEqual({
        ...{ outcome: 'questionnaire', questionnaireId: testUuid('asked:1') },
      });
      expect(await storedFor(pooledCourseId)).toMatchObject([
        { status: 'pending', roundId: testUuid('round:1') },
      ]);
      const [, open] = received(polis);
      expect(open).toMatchObject({
        ...{ from: CreateCourseWishUcDef.name, person: asActor },
        input: {
          ...{ roundId: testUuid('round:1'), polisId: SCHOOL },
          occasion: { key: pooledCourseId },
          asked: [{ askedId: testUuid('asked:1'), personId: ACTOR_ID }],
        },
      });
      expect(JSON.stringify(open?.input)).toContain(
        findCoursePool(pooledCourseId)?.questions[0]?.question as string,
      );
    });

    it('прежнее желание снято — следующая попытка', async () => {
      seed(pooledCourseId, 'cancelled');

      expect(expectOk(await wishCourse()).questionnaireId).toBe(
        testUuid('asked:2'),
      );
    });

    it('анкета этого курса уже открыта (в том числе перенесённая) — она же', async () => {
      const open = progress(
        { occasion: { kind: 'course-wish', key: pooledCourseId, label: '' } },
        { personId: ACTOR_ID },
      );
      polis.answer(ListRoundProgressUcDef, () => ok({ items: [open] }));

      expect(expectOk(await wishCourse()).questionnaireId).toBe(
        open.asked[0]?.askedId,
      );
      expect(await storedFor(pooledCourseId)).toMatchObject([
        { roundId: open.roundId },
      ]);
      expect(polis.received).toHaveLength(1);
    });

    it('круг не открылся — отказ polis как ответ, желание не записано', async () => {
      polis.answer(OpenRoundUcDef, SILENT);

      expectErr(await wishCourse(), 'SERVICE_UNAVAILABLE');
      expect(await storedFor(pooledCourseId)).toEqual([]);
    });

    it('от чтения до записи — в очереди кругов: сверка не примет круг за сироту', async () => {
      await wishCourse();

      expect(taskTurns.taken).toEqual([COURSE_ROUND_TURN]);
    });
  });

  describe('конфликт', () => {
    // Статус — значение, которое правило `unique` переносит в payload.
    it('WISH_ALREADY_EXISTS при активном желании — со статусом существующего', async () => {
      seed(plainCourseId, 'pending');

      const res = await makeUc().handle(
        { courseId: plainCourseId },
        asActor,
        TEST_TRACE,
      );

      const error = expectErr(res, 'WISH_ALREADY_EXISTS');
      expect(error.payload).toEqual({
        userId: ACTOR_ID,
        courseId: plainCourseId,
        status: 'pending',
      });
      expect(await storedFor(plainCourseId)).toHaveLength(1);
    });
  });

  describe('курс недоступен для записи', () => {
    it('enrollable: false → WISH_COURSE_NOT_FOUND, ничего не записано', async () => {
      enrollment({ enrollable: false });

      const res = await makeUc().handle(
        { courseId: plainCourseId },
        asActor,
        TEST_TRACE,
      );

      const error = expectErr(res, 'WISH_COURSE_NOT_FOUND');
      expect(error.payload).toEqual({ courseId: plainCourseId });
      expect(await storedFor(plainCourseId)).toEqual([]);
      expect(polis.received).toEqual([]);
    });

    it('сначала курс, затем дубль: при недоступном курсе — WISH_COURSE_NOT_FOUND', async () => {
      seed(plainCourseId, 'expressed');
      enrollment({ enrollable: false });

      const res = await makeUc().handle(
        { courseId: plainCourseId },
        asActor,
        TEST_TRACE,
      );

      expectErr(res, 'WISH_COURSE_NOT_FOUND');
    });

    it('курс спрашивается через фасад от имени UC и вызывающего', async () => {
      await makeUc().handle({ courseId: plainCourseId }, asActor, TEST_TRACE);

      expect(received(course)).toEqual([
        {
          from: CreateCourseWishUcDef.name,
          person: asActor,
          input: { courseId: plainCourseId },
        },
      ]);
    });

    it('сбой фасада курсов — ошибка как есть, ничего не записано', async () => {
      course.answer(GetCourseEnrollmentUcDef, () =>
        CoreErrors.SERVER_INTERNAL.err(),
      );

      const res = await makeUc().handle(
        { courseId: plainCourseId },
        asActor,
        TEST_TRACE,
      );

      expectErr(res, 'SERVER_INTERNAL');
      expect(await storedFor(plainCourseId)).toEqual([]);
    });
  });
});
