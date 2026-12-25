import {
  ListCaseWaitersUcDef,
  STREAM_WAIT_TASK_KINDS,
  type StreamAr,
  type StreamModuleDef,
  type StudentAr,
  StudentProgressDqs,
  type WaitWhat,
} from '@o-scl/domain/stream';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof ListCaseWaitersUcDef>;

/** Задача записи, которая может ждать: что ждёт, запись и её поток. */
type Loaded =
  | {
      readonly what: WaitWhat;
      readonly student: StudentAr;
      readonly stream: StreamAr | undefined;
    }
  | undefined;

/**
 * Получатели вести ждущему — query уведомления `waitNoticed`: вид задачи →
 * чего ждёт запись (`STREAM_WAIT_TASK_KINDS`), запись — `refs.studentId`;
 * ждёт ли — `StudentAr.waitDays` («ждёт итога» — `StudentProgressDqs` по
 * снимку потока). Задача чужого вида или записи нет — пусто. Зовёт система
 * без субъекта; ничего не пишет.
 */
export class ListCaseWaitersUc extends UseCaseFromDef<
  typeof ListCaseWaitersUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListCaseWaitersUcDef, deps, module);
  }

  protected async load({ kind, refs }: Input) {
    const what = STREAM_WAIT_TASK_KINDS[kind];
    const studentId = refs.studentId;
    if (what === undefined || studentId === undefined) return ok(undefined);
    const student = await this.resolve.students.findById(studentId);
    if (student === undefined) return ok(undefined);
    const stream =
      what === 'outcome'
        ? await this.resolve.streams.findById(student.view().streamId)
        : undefined;
    return ok({ what, student, stream });
  }

  protected async execute(_: Input, loaded: Loaded, __: UnitOfWork) {
    if (loaded === undefined) return ok([]);
    const { what, student, stream } = loaded;
    const awaitsOutcome =
      stream !== undefined &&
      new StudentProgressDqs(
        stream.view().contentSnapshot,
        student,
      ).awaitsOutcome();
    const days = student.waitDays(what, awaitsOutcome, this.now());
    return ok(days === undefined ? [] : [{ userId: student.view().userId }]);
  }
}
