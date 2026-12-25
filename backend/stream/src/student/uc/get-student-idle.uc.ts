import {
  GetStudentIdleUcDef,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentIdleFacts,
  StudentProgressDqs,
} from '@o-scl/domain/stream';
import { err, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `canSeeIdle`: запись и её поток. */
type Loaded = { readonly student: StudentAr; readonly stream: StreamAr };

type Input = ParsedInputOf<typeof GetStudentIdleUcDef>;

/**
 * Простой записи на момент запроса: запись ищется по `studentId` и должна
 * относиться к потоку входа (`refs` задачи и адрес экрана не доверенные).
 * Дни, задачи, отметки и прогноз цепочки срока — `StudentAr.idleState` с
 * фактами обхода (`StudentIdleFacts`); прогресс и текущий шаг —
 * `StudentProgressDqs` по снимку потока; пауза и сроки «📅» —
 * `StudentAr.pauseState`, `pauseEnds` в днях школы; конец паузы простоя —
 * последним днём школы; с какого дня паузы сообщат ментору и какой день ему
 * сообщён — `StudentAr.pauseMentor`; сроки кнопок «Напомнить позже» —
 * `StudentAr.keepEnds` тем же правилом, что `keepStudent`.
 */
export class GetStudentIdleUc extends UseCaseFromDef<
  typeof GetStudentIdleUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStudentIdleUcDef, deps, module);
  }

  protected async load({ streamId, studentId }: Input) {
    const { streams, students } = this.resolve;
    const student = await students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ student, stream });
  }

  protected async execute(_: Input, { student, stream }: Loaded) {
    const { uuid, userId, streamId } = student.view();
    const dqs = new StudentProgressDqs(stream.view().contentSnapshot, student);
    const { completed, total } = dqs.computeProgress();
    const next = dqs.currentStep();
    const at = this.now();
    const facts = StudentIdleFacts.of(stream, student);
    const day = new SchoolDay(this.resolve.schoolZone);
    const ends = student.pauseEnds(at, facts, day);
    const mentorDays = student.pauseMentor(at, facts, day);
    const keepEnds = student.keepEnds(at, facts, day);
    const { pauseInIdleUntil, ...idle } = student.idleState(at, facts);
    return ok({
      studentId: uuid,
      userId,
      streamId,
      ...idle,
      ...(pauseInIdleUntil === undefined
        ? {}
        : { pauseInIdleLastDay: day.lastDayBefore(pauseInIdleUntil) }),
      progress: { completed, total },
      ...(next === undefined ? {} : { next }),
      pause: student.pauseState(at, facts, day),
      ...(ends === undefined ? {} : { ends }),
      ...mentorDays,
      ...(keepEnds === undefined ? {} : { keepEnds }),
    });
  }
}
