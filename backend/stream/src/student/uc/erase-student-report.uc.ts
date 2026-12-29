import {
  EraseStudentReportUcDef,
  ProjectGoals,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentReportAr,
} from '@o-scl/domain/stream';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StudentReportId } from '../../student-report/student-report-id';

type Input = ParsedInputOf<typeof EraseStudentReportUcDef>;
type Loaded = { readonly student: StudentAr };

/**
 * Просьба стереть запись о своём дне: отметка школы (потеряна — заводится).
 * Стирает задание `syncStudentReports`.
 */
export class EraseStudentReportUc extends UseCaseFromDef<
  typeof EraseStudentReportUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(EraseStudentReportUcDef, deps, module);
  }

  protected async load({ studentId }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (!student) return StudentErrors.NOT_FOUND.err();
    return ok({ student });
  }

  protected async execute(
    { goalId, day }: Input,
    { student }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    const goals = new ProjectGoals(student.study().goals);
    const projectId = goals.projectOf(goalId);
    if (projectId === undefined) return StudentErrors.REPORT_NOT_FOUND.err();
    const uuid = StudentReportId.of(student.uuid, goalId, day);
    const known = await this.resolve.studentReports.findById(uuid);
    const { uuid: studentId, streamId } = student.view();
    const found = known
      ? ok(known)
      : StudentReportAr.create(
          { uuid, studentId, streamId, projectId, goalId, day },
          this.now(),
        );
    if (!found.ok) return found;
    const asked = found.value.askErase(this.subject(caller).uuid, this.now());
    if (!asked.ok) return asked;
    if (asked.value === 'changed') {
      uow.register(found.value, this.resolve.studentReports);
    }
    return ok({});
  }
}
