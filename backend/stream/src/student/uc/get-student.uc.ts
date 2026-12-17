import {
  GetStudentUcDef,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное: запись по id; нет — нет. */
type Loaded = { readonly student: StudentAr | undefined };

type Input = ParsedInputOf<typeof GetStudentUcDef>;

/** `getStudent`: запись студента по id для соседних модулей; нет — пустой ответ. */
export class GetStudentUc extends UseCaseFromDef<
  typeof GetStudentUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStudentUcDef, deps, module);
  }

  protected async load({ studentId }: Input) {
    return ok({ student: await this.resolve.students.findById(studentId) });
  }

  protected async execute(_: Input, { student }: Loaded) {
    return ok(student === undefined ? {} : { student: student.view() });
  }
}
