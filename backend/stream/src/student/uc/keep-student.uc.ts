import {
  KEEP_TERM,
  KeepStudentUcDef,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentIdleFacts,
  StudyTerm,
} from '@o-scl/domain/stream';
import { CoreErrors, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `canKeep`: запись и её поток. */
type Loaded = { readonly student: StudentAr; readonly stream: StreamAr };

type Input = ParsedInputOf<typeof KeepStudentUcDef>;

/**
 * «Оставить» студента: запись ищется по `studentId` и должна относиться к
 * потоку входа (адрес экрана не доверенный — чужая запись `NOT_FOUND`).
 * Срок — начало дня школы через дни `StudyTerm` (обход в 19:00 UTC — полночь
 * школы: дело откроется в начале названного дня); факты — как у обхода
 * (`StudentIdleFacts`); решение и отказы — `StudentAr.keep`.
 */
export class KeepStudentUc extends UseCaseFromDef<
  typeof KeepStudentUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(KeepStudentUcDef, deps, module);
  }

  protected async load({ streamId, studentId }: Input) {
    const { streams, students } = this.resolve;
    const student = await students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ student, stream });
  }

  protected async execute(
    { remindIn }: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
  ) {
    const at = this.now();
    const days =
      remindIn === undefined ? undefined : StudyTerm.days(remindIn, KEEP_TERM);
    // Вход уже разобран схемой `KeepTermVo` тем же правилом: ветка — страховка
    if (remindIn !== undefined && days === undefined) {
      return CoreErrors.INPUT_VALIDATION.err({
        issues: [{ path: 'remindIn', message: 'Срок вне формата или границ' }],
      });
    }
    const day = new SchoolDay(this.resolve.schoolZone);
    const until =
      days === undefined ? undefined : day.startOfDayAfter(at, days);
    const kept = student.keep(
      until,
      StudentIdleFacts.of(stream, student),
      day,
      at,
    );
    if (!kept.ok) return kept;
    uow.register(student, this.resolve.students);
    return ok(until === undefined ? {} : { until });
  }
}
