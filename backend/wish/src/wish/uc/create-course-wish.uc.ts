import {
  type CourseEnrollment,
  GetCourseEnrollmentUcDef,
} from '@o-scl/domain/course/contract';
import {
  GetRoundUcDef,
  ListRoundProgressUcDef,
  OpenRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  CreateCourseWishUcDef,
  findCoursePool,
  WishAr,
  type WishModuleDef,
} from '@o-scl/domain/wish';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';
import { CourseRoundOpening } from '../course-round-opening';

/** Контекст правила `unique` — желания человека на этот курс. */
type Loaded = {
  readonly courseId: string;
  readonly userId: string;
  readonly target: { readonly kind: 'course'; readonly courseId: string };
  readonly wishes: readonly WishAr[];
};

/** Контекст правила `courseEnrollable` — ответ модуля курсов. */
type Fetched = { readonly enrollment: CourseEnrollment };

type Input = ParsedInputOf<typeof CreateCourseWishUcDef>;

/**
 * «Хочу»: сначала круг анкеты в polis, потом желание. Не записалось желание —
 * повтор возьмёт тот же круг, а без повтора его через час закроет сверка.
 *
 * @see ./create-course-wish.uc.test.ts
 */
export class CreateCourseWishUc extends UseCaseFromDef<
  typeof CreateCourseWishUcDef,
  WishDeps,
  Loaded,
  Identified,
  Fetched
> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(CreateCourseWishUcDef, deps, module);
  }

  /** Круг уже есть, желания ещё нет: сверка и второе нажатие ждут конца. */
  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run(COURSE_ROUND_TURN, () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ courseId }: Input, caller: Caller<Identified>) {
    const userId = this.subject(caller).uuid;
    const target = { kind: 'course', courseId } as const;
    return ok({
      ...{ courseId, userId, target },
      wishes: await this.resolve.wishes.findAllByUserAndTarget(userId, target),
    });
  }

  protected override async fetch(
    { courseId }: Input,
    _: Loaded,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const enrollment = await this.call(
      GetCourseEnrollmentUcDef,
      { courseId },
      caller,
      trace,
    );
    return enrollment.ok ? ok({ enrollment: enrollment.value }) : enrollment;
  }

  protected async execute(
    { courseId }: Input,
    { userId, wishes }: Loaded,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const pool = findCoursePool(courseId);
    const opened = pool
      ? await this.opening(caller, trace).open({
          ...{ personId: userId, courseId, questions: pool.questions },
          pastWishes: wishes.length,
        })
      : ok(undefined);
    if (!opened.ok) return opened;
    const round = opened.value;
    const wish = WishAr.createForCourse(
      {
        ...{ uuid: crypto.randomUUID(), userId, courseId },
        roundId: round?.roundId,
      },
      this.now(),
    );
    if (!wish.ok) return wish;
    uow.register(wish.value, this.resolve.wishes);
    return ok(
      round
        ? ({
            outcome: 'questionnaire',
            questionnaireId: round.askedId,
          } as const)
        : ({ outcome: 'instant' } as const),
    );
  }

  private opening(caller: Caller<Identified>, trace: Trace) {
    const { roundIdsOf, schoolPolisId } = this.resolve;
    return new CourseRoundOpening({
      progress: () => this.call(ListRoundProgressUcDef, {}, caller, trace),
      openRound: (input) => this.call(OpenRoundUcDef, input, caller, trace),
      getRound: (roundId) =>
        this.call(GetRoundUcDef, { roundId }, caller, trace),
      ...{ idsOf: roundIdsOf, polisId: schoolPolisId },
    });
  }
}
