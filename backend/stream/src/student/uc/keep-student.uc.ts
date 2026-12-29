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
import { type Caller, CoreErrors, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `canKeep`: запись и её поток. */
type Loaded = {
  readonly student: StudentAr;
  readonly stream: StreamAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};

type Input = ParsedInputOf<typeof KeepStudentUcDef>;

/**
 * «Напомнить позже» о студенте: запись ищется по `studentId` и должна
 * относиться к потоку входа (адрес экрана не доверенный — чужая запись
 * `NOT_FOUND`). Срок `remindIn` разбирается в дни (`StudyTerm`); момент
 * напоминания, решение и отказы — `StudentAr.keep` (то же правило отдаёт
 * чтение `getStudentIdle.keepEnds`); факты — как у обхода (`StudentIdleFacts`).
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

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ streamId, studentId }: Input) {
    const { streams, students } = this.resolve;
    const student = await students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ student, stream, touched: [student] });
  }

  protected async execute(
    { remindIn }: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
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
    const before = student.copy();
    const kept = student.keep(
      days,
      StudentIdleFacts.of(stream, student),
      new SchoolDay(this.resolve.schoolZone),
      at,
    );
    if (!kept.ok) return kept;
    const followed = await new StudentCommandTasks({
      op: this,
      deps: this.resolve,
      caller,
      trace,
    }).follow({
      stream,
      before,
      after: student,
      by: this.subject(caller).uuid,
    });
    if (!followed.ok) return followed;
    uow.register(student, this.resolve.students);
    return ok(kept.value);
  }
}
