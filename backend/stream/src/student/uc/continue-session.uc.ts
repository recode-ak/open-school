import {
  ContinueSessionUcDef,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
} from '@o-scl/domain/stream';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = {
  readonly student: StudentAr;
  /** Чьи дела меняет занятие: ментор и полис — его. */
  readonly stream: StreamAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};
type Input = ParsedInputOf<typeof ContinueSessionUcDef>;

export class ContinueSessionUc extends UseCaseFromDef<
  typeof ContinueSessionUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ContinueSessionUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ studentId, streamId }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return StudentErrors.NOT_FOUND.err();
    return ok({ student, stream, touched: [student] });
  }

  protected async execute(
    _: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const before = student.copy();
    const continued = student.continueSession(this.now());
    if (!continued.ok) return continued;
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
    return continued;
  }
}
