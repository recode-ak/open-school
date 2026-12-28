import {
  ApproveEnrollmentRequestUcDef,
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
import { StudentPolisAct } from '../../polis/student-polis-act';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `canDecideRequest`: заявка и поток. */
type Loaded = {
  readonly stream: StreamAr;
  readonly student: StudentAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};

type Input = ParsedInputOf<typeof ApproveEnrollmentRequestUcDef>;

/** Первый шаг — из снимка потока на момент одобрения, а не из заявки. */
export class ApproveEnrollmentRequestUc extends UseCaseFromDef<
  typeof ApproveEnrollmentRequestUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ApproveEnrollmentRequestUcDef, deps, module);
  }

  protected async load({ studentId, streamId }: Input) {
    const { streams, students } = this.resolve;
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    const student = await students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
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
    const act = this.act(caller, trace);
    const polis = await act.open(stream);
    if (!polis.ok) return polis;
    const by = this.subject(caller).uuid;
    const periodId = act.periodId(stream, student.uuid, 'accepted', at);
    const begun = student.begin('approve', { by, periodId }, at);
    if (!begun.ok) return begun;
    const done = await act.perform({ stream, student, polis: polis.value });
    if (!done.ok) return done;
    uow.register(student, this.resolve.students);
    return ok({});
  }

  private act(caller: Caller<StreamUser>, trace: Trace): StudentPolisAct {
    return new StudentPolisAct({
      deps: this.resolve,
      source: this.def.name,
      caller,
      call: (def, input, by) => this.call(def, input, by, trace),
      createUow: () => this.createUow(trace),
      now: () => this.now(),
    });
  }
}
