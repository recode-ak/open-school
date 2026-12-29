import { ListPersonReportsUcDef } from '@o-scl/domain/reports/contract';
import {
  type ListStudentReportsUcDef as Def,
  ListStudentReportsUcDef,
  RECORDS_DAYS,
  type ReportEntry,
  SchoolDay,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentReports,
} from '@o-scl/domain/stream';
import { type Caller, ok, type Trace } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StudentReportId } from '../../student-report/student-report-id';

type Input = ParsedInputOf<typeof Def>;
type Loaded = { readonly student: StudentAr };
type Fetched = { readonly entries: readonly ReportEntry[] };

/**
 * Записи школы о днях студента: читаются из «Отчётности» polis после права,
 * просьбы стереть — из своих отметок.
 */
export class ListStudentReportsUc extends UseCaseFromDef<
  typeof Def,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListStudentReportsUcDef, deps, module);
  }

  protected async load({ studentId }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (!student) return StudentErrors.NOT_FOUND.err();
    return ok({ student });
  }

  protected override async fetch(
    _: Input,
    { student }: Loaded,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const school = new SchoolDay(this.resolve.schoolZone);
    const now = this.now();
    const read = await this.call(
      ListPersonReportsUcDef,
      {
        personId: student.view().userId,
        from: school.dayOf(school.startOfDayAfter(now, -RECORDS_DAYS)),
        to: school.dayOf(now),
        timeZone: this.resolve.schoolZone.name,
      },
      caller,
      trace,
    );
    if (!read.ok) return read;
    return ok({ entries: read.value.entries });
  }

  protected async execute(
    _: Input,
    { student, entries }: Loaded & Fetched,
    __: UnitOfWork,
  ) {
    const awaiting = await this.resolve.studentReports.findAwaitingPolis();
    const asked = awaiting.filter((it) => it.reportStatus() === 'erasing');
    return ok({
      records: new StudentReports({
        ownId: (goalId, day) => StudentReportId.of(student.uuid, goalId, day),
        askedIds: new Set(asked.map((it) => it.uuid)),
      }).lines(entries),
    });
  }
}
