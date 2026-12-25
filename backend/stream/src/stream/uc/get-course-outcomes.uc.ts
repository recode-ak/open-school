import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  CourseOutcomesDqs,
  GetCourseOutcomesUcDef,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof GetCourseOutcomesUcDef>;

type Fetched = { readonly moduleIds: readonly string[] };

/**
 * Итоги курса: курс — через `course` после Policy (API-07), записи — одной
 * выборкой законченных потоков курса. Расчёт — `CourseOutcomesDqs`.
 */
export class GetCourseOutcomesUc extends UseCaseFromDef<
  typeof GetCourseOutcomesUcDef,
  StreamDeps,
  undefined,
  Identified,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetCourseOutcomesUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected override async fetch(
    { courseId }: Input,
    _: undefined,
    caller: Caller,
    trace: Trace,
  ) {
    const course = await this.call(GetCourseUcDef, { courseId }, caller, trace);
    return course.ok ? ok({ moduleIds: course.value.moduleIds }) : course;
  }

  protected async execute(_: Input, { moduleIds }: Fetched, __: UnitOfWork) {
    const outcomes = new CourseOutcomesDqs(
      moduleIds,
      await this.resolve.streams.findAll(),
    );
    return ok(
      outcomes.outcomes(
        await this.resolve.students.findByStreams(outcomes.streamIds()),
      ),
    );
  }
}
