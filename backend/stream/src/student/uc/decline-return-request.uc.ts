import {
  DeclineReturnRequestUcDef,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
} from '@o-scl/domain/stream';
import { err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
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
    { student }: Loaded,
    uow: UnitOfWork,
  ) {
    const declined = student.declineReturn(reason, this.now());
    if (!declined.ok) return declined;
    uow.register(student, this.resolve.students);
    return ok({});
  }
}
