import {
  DeclineReturnRequestUcDef,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `canDecideRequest`: запись и поток. */
type Loaded = {
  readonly student: StudentAr;
  readonly stream: StreamAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};
type Input = ParsedInputOf<typeof DeclineReturnRequestUcDef>;

/** Отказ по просьбе вернуться: ждёт ли просьба — `StudentAr.declineReturn`. */
export class DeclineReturnRequestUc extends UseCaseFromDef<
  typeof DeclineReturnRequestUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(DeclineReturnRequestUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ studentId, streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    const student = await this.resolve.students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    return ok({ student, stream, touched: [student] });
  }

  protected async execute(
    { reason }: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const before = student.copy();
    const declined = student.declineReturn(reason, this.now());
    if (!declined.ok) return declined;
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
    return ok({});
  }
}
