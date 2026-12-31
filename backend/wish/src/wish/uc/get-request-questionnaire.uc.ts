import { GetCoursesIncludingModuleUcDef } from '@o-scl/domain/course/contract';
import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  GetStudentUcDef,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import {
  CourseAnswersDqs,
  type CourseAnswersView,
  GetRequestQuestionnaireUcDef,
  type RequestQuestionnaireCtx,
  type WishModuleDef,
  WishSelectionDqs,
} from '@o-scl/domain/wish';
import {
  type Caller,
  err,
  type OutputOf,
  ok,
  type Result,
  type UseCaseErrorOf,
} from 'dmg-core';
import { type ParsedInputOf, type Trace, UseCaseFromDef } from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';

type Input = ParsedInputOf<typeof GetRequestQuestionnaireUcDef>;
type Spoken = OutputOf<typeof ListPersonAnswersUcDef>;
type Fetched = {
  readonly userId: string;
  readonly questionnaire: CourseAnswersView | undefined;
};

/** @see ./get-request-questionnaire.uc.test.ts */
export class GetRequestQuestionnaireUc extends UseCaseFromDef<
  typeof GetRequestQuestionnaireUcDef,
  WishDeps,
  RequestQuestionnaireCtx,
  OpenSchoolSubject,
  Fetched
> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(GetRequestQuestionnaireUcDef, deps, module);
  }

  /** Записи или потока нет — пустой контекст: ментор и подавший получат тот же отказ. */
  protected async load(
    { studentId }: Input,
    caller: Caller<OpenSchoolSubject>,
    trace: Trace,
  ) {
    // biome-ignore lint/plugin: API-07: заявка нужна Policy — право ментора, пока она ждёт
    const read = await this.call(GetStudentUcDef, { studentId }, caller, trace);
    if (!read.ok) return read;
    const { student } = read.value;
    if (!student) return ok({});
    const { streamId, userId } = student;
    // biome-ignore lint/plugin: API-07: ментор потока нужен Policy
    const stream = await this.call(GetStreamUcDef, { streamId }, caller, trace);
    if (!stream.ok) {
      const { error } = stream;
      return error.code === StreamErrors.NOT_FOUND.code ? ok({}) : err(error);
    }
    const { moduleId, mentorId } = stream.value;
    const { category } = student.outcome;
    return ok({ request: { userId, moduleId, mentorId, category } });
  }

  protected override async fetch(
    _: Input,
    { request }: RequestQuestionnaireCtx,
    caller: Caller<OpenSchoolSubject>,
    trace: Trace,
  ) {
    if (!request) return StudentErrors.NOT_FOUND.err();
    const { userId, moduleId } = request;
    const wished = new WishSelectionDqs(
      await this.resolve.wishes.findByUser(userId),
    ).courseIds(userId);
    if (wished.length === 0) return ok({ userId, questionnaire: undefined });
    const courses = await this.call(
      GetCoursesIncludingModuleUcDef,
      { moduleId, courseIds: wished },
      caller,
      trace,
    );
    if (!courses.ok) return courses;
    const found = await this.answersOf(
      { userId, courseIds: courses.value.courseIds },
      caller,
      trace,
    );
    return found.ok ? ok({ userId, questionnaire: found.value }) : found;
  }

  /** Новые сверху, поэтому дочитываем, только пока не нашли. */
  private async answersOf(
    about: { readonly userId: string; readonly courseIds: readonly string[] },
    caller: Caller<OpenSchoolSubject>,
    trace: Trace,
  ): Promise<
    Result<
      CourseAnswersView | undefined,
      UseCaseErrorOf<typeof ListPersonAnswersUcDef>
    >
  > {
    const { userId, courseIds } = about;
    const { schoolPolisId } = this.resolve;
    let offset: number | undefined = 0;
    while (courseIds.length > 0 && offset !== undefined) {
      const page: Result<
        Spoken,
        UseCaseErrorOf<typeof ListPersonAnswersUcDef>
      > = await this.call(
        ListPersonAnswersUcDef,
        { personIds: [userId], polisIds: [schoolPolisId], offset },
        caller,
        trace,
      );
      if (!page.ok) return page;
      const { items, next }: Spoken = page.value;
      const latest = new CourseAnswersDqs(items).latest(courseIds);
      if (latest) return ok(latest);
      offset = next;
    }
    return ok(undefined);
  }

  protected async execute(_: Input, { userId, questionnaire }: Fetched) {
    return ok({ userId, ...(questionnaire && { questionnaire }) });
  }
}
