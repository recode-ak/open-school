import {
  GetStudentWaitUcDef,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentProgressDqs,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `canSeeWait`: своя запись; поток — для итога. */
type Loaded = {
  readonly student: StudentAr;
  readonly stream: StreamAr | undefined;
};

type Input = ParsedInputOf<typeof GetStudentWaitUcDef>;

/**
 * Сколько своя запись ждёт по задаче — дни вести ждущему: `StudentAr.waitDays`
 * («ждёт итога» — `StudentProgressDqs` по снимку потока; потока нет — не
 * ждёт). Не ждёт — `NOT_WAITING`.
 */
export class GetStudentWaitUc extends UseCaseFromDef<
  typeof GetStudentWaitUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStudentWaitUcDef, deps, module);
  }

  protected async load({ studentId, what }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (student === undefined) return StudentErrors.NOT_FOUND.err();
    const stream =
      what === 'outcome'
        ? await this.resolve.streams.findById(student.view().streamId)
        : undefined;
    return ok({ student, stream });
  }

  protected async execute({ what }: Input, { student, stream }: Loaded) {
    const awaitsOutcome =
      stream !== undefined &&
      new StudentProgressDqs(
        stream.view().contentSnapshot,
        student,
      ).awaitsOutcome();
    const days = student.waitDays(what, awaitsOutcome, this.now());
    if (days === undefined) return StudentErrors.NOT_WAITING.err();
    return ok({ days });
  }
}
