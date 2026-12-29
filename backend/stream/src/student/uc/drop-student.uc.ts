import {
  DropStudentUcDef,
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
import { StudentPolisAct } from '../../polis/student-polis-act';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = {
  readonly stream: StreamAr;
  readonly student: StudentAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};
type Input = ParsedInputOf<typeof DropStudentUcDef>;

export class DropStudentUc extends UseCaseFromDef<
  typeof DropStudentUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(DropStudentUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ studentId, streamId }: Input) {
    const { streams, students } = this.resolve;
    const stream = await streams.findById(streamId);
    const student = await students.findById(studentId);
    if (stream === undefined || !student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    return ok({ stream, student, touched: [student] });
  }

  protected async execute(
    _: Input,
    { stream, student }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const at = this.now();
    const act = new StudentPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const polis = await act.open(stream);
    if (!polis.ok) return polis;
    const by = this.subject(caller).uuid;
    const begun = student.begin('drop', { by }, at);
    if (!begun.ok) return begun;
    const done = await act.perform(
      { stream, student, polis: polis.value },
      uow,
    );
    if (!done.ok) return done;
    return ok({});
  }
}
