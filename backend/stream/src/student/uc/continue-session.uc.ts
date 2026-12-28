import {
  ContinueSessionUcDef,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = {
  readonly student: StudentAr;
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

  protected async load({ studentId, streamId }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    return ok({ student, touched: [student] });
  }

  protected async execute(_: Input, { student }: Loaded, uow: UnitOfWork) {
    const continued = student.continueSession(this.now());
    if (!continued.ok) return continued;
    uow.register(student, this.resolve.students);
    return continued;
  }
}
