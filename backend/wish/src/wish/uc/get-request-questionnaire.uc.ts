import { GetCoursesIncludingModuleUcDef } from '@o-scl/domain/course/contract';
import {
  type CourseAnswersView,
  GetCourseAnswersUcDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  GetStreamUcDef,
  GetStudentUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import {
  GetRequestQuestionnaireUcDef,
  type RequestQuestionnaireCtx,
  type WishModuleDef,
  WishPolicy,
  WishSelectionDqs,
} from '@o-scl/domain/wish';
import { type Caller, CoreErrors, err, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, type Trace, UseCaseFromDef } from 'dmg-core/app';
import type { WishDeps } from '../../wish.module';

type Input = ParsedInputOf<typeof GetRequestQuestionnaireUcDef>;

/** Добытое после права: подавший и анкета его курса; не заполнял — анкеты нет. */
type Fetched = {
  readonly answer: {
    readonly userId: string;
    readonly questionnaire?: CourseAnswersView;
  };
};

/**
 * `getRequestQuestionnaire`: контекст Policy — запись-заявка и её поток из
 * модуля потоков (`load`, два вызова с причиной, D-58); после права —
 * курсы желаний подавшего, признанные включающими модуль потока, и поздняя
 * завершённая анкета одного из них. Записи или потока нет — контекста нет,
 * отказ Policy (`ACCESS_DENIED`): существование записи не различимо.
 */
export class GetRequestQuestionnaireUc extends UseCaseFromDef<
  typeof GetRequestQuestionnaireUcDef,
  WishDeps,
  RequestQuestionnaireCtx,
  Identified,
  Fetched
> {
  constructor(deps: WishDeps, module: typeof WishModuleDef) {
    super(GetRequestQuestionnaireUcDef, deps, module);
  }

  protected async load(
    { studentId }: Input,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    // biome-ignore lint/plugin: API-07: поток и статус записи нужны Policy — право ментора этой заявки
    const read = await this.call(GetStudentUcDef, { studentId }, caller, trace);
    if (!read.ok) return read;
    const { student } = read.value;
    if (student === undefined) return ok({});
    const { streamId, userId } = student;
    // biome-ignore lint/plugin: API-07: ментор потока нужен Policy
    const stream = await this.call(GetStreamUcDef, { streamId }, caller, trace);
    if (!stream.ok) {
      const { error } = stream;
      if (error.code === StreamErrors.NOT_FOUND.code) return ok({});
      return err(error);
    }
    const { moduleId, mentorId } = stream.value;
    const category = student.outcome.category;
    return ok({
      request: { userId, streamId, moduleId, mentorId, category },
    });
  }

  /**
   * После права (D-58): желания подавшего → курсы, включающие модуль потока,
   * → поздняя завершённая анкета. Кандидатов или курсов нет — без вызова.
   */
  protected override async fetch(
    _: Input,
    { request }: RequestQuestionnaireCtx,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    if (request === undefined) {
      // Policy без записи отказывает раньше `fetch`; ветка — для типа контекста.
      const { name, denyMessage } =
        WishPolicy.rules.canReadRequestQuestionnaire;
      return CoreErrors.ACCESS_DENIED.err({ rule: name, denyMessage });
    }
    const { userId, moduleId } = request;
    const candidates = new WishSelectionDqs(
      await this.resolve.wishes.findByUser(userId),
    ).courseIds(userId);
    if (candidates.length === 0) return ok({ answer: { userId } });
    const courses = await this.call(
      GetCoursesIncludingModuleUcDef,
      { moduleId, courseIds: candidates },
      caller,
      trace,
    );
    if (!courses.ok) return courses;
    const { courseIds } = courses.value;
    if (courseIds.length === 0) return ok({ answer: { userId } });
    const answers = await this.call(
      GetCourseAnswersUcDef,
      { respondentId: userId, courseIds },
      caller,
      trace,
    );
    if (!answers.ok) return answers;
    return ok({ answer: { userId, ...answers.value } });
  }

  protected async execute(
    _: Input,
    { answer }: RequestQuestionnaireCtx & Fetched,
  ) {
    return ok(answer);
  }
}
