import {
  NoticeWaitingErDef,
  STREAM_WAIT_TASK_KINDS,
  type StreamModuleDef,
  type StudentAr,
  StudentProgressDqs,
  type WaitWhat,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Def = typeof NoticeWaitingErDef;

/**
 * Весть ждущему: на `task.task.reminded` дела ждущей записи (вид — из
 * `STREAM_WAIT_TASK_KINDS`, запись — `refs.studentId`) перечитывает запись и
 * отдаёт решение `StudentAr.noticeWait`; «ждёт итога» — по снимку потока
 * (`StudentProgressDqs`), потока нет — не ждёт. Ждёт — запись с событием
 * `waitNoticed` в UoW; не ждёт, записи нет или вид чужой — ничего.
 */
export class NoticeWaitingEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(NoticeWaitingErDef, deps, module);
  }

  protected async react(event: ReactionEnvelopeOf<Def>, uow: UnitOfWork) {
    const { kind, refs, first } = event.payload;
    const what = STREAM_WAIT_TASK_KINDS[kind];
    const studentId = refs.studentId;
    if (what === undefined || studentId === undefined) return ok();
    const student = await this.resolve.students.findById(studentId);
    if (student === undefined) return ok();
    const awaitsOutcome = await this.awaitsOutcome(what, student);
    const noticed = student.noticeWait(what, first, awaitsOutcome, this.now());
    if (!noticed.ok) return noticed;
    if (noticed.value === 'noticed') {
      uow.register(student, this.resolve.students);
    }
    return ok();
  }

  /** Ждёт ли запись итога по снимку её потока; не про итог — не читается. */
  private async awaitsOutcome(
    what: WaitWhat,
    student: StudentAr,
  ): Promise<boolean> {
    if (what !== 'outcome') return false;
    const stream = await this.resolve.streams.findById(student.view().streamId);
    return (
      stream !== undefined &&
      new StudentProgressDqs(
        stream.view().contentSnapshot,
        student,
      ).awaitsOutcome()
    );
  }
}
