import {
  PAUSE_TERM,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentIdleFacts,
  StudyTerm,
  TakePauseUcDef,
} from '@o-scl/domain/stream';
import { type Caller, CoreErrors, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное: запись и её поток (факты простоя); Policy `canPause` смотрит запись. */
type Loaded = {
  readonly student: StudentAr;
  readonly stream: StreamAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};

type Input = ParsedInputOf<typeof TakePauseUcDef>;

/**
 * «Взять паузу»: запись ищется по `studentId` и должна относиться к потоку
 * входа (адрес экрана не доверенный — чужая запись `NOT_FOUND`). Срок — дни
 * `StudyTerm` в границах `PAUSE_TERM` или «как было» (`asBefore`); день
 * школы — зона школы; факты — как у обхода (`StudentIdleFacts`); правило и
 * отказы — `StudentAr.takePause`.
 */
export class TakePauseUc extends UseCaseFromDef<
  typeof TakePauseUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(TakePauseUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ streamId, studentId }: Input) {
    const { streams, students } = this.resolve;
    const student = await students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    const stream = await streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ student, stream, touched: [student] });
  }

  protected async execute(
    { term, seenUntil }: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const request = this.request(term);
    // Вход уже разобран схемой `PauseTermVo` тем же правилом: ветка — страховка
    if (request === undefined) {
      return CoreErrors.INPUT_VALIDATION.err({
        issues: [{ path: 'term', message: 'Срок вне формата или границ' }],
      });
    }
    const before = student.copy();
    const taken = student.takePause(
      seenUntil === undefined ? request : { ...request, seenUntil },
      StudentIdleFacts.of(stream, student),
      new SchoolDay(this.resolve.schoolZone),
      this.now(),
    );
    if (!taken.ok) return taken;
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
    return ok(taken.value);
  }

  /** Срок входа → запрос агрегата: дни `StudyTerm` или «как было». */
  private request(
    term: Input['term'],
  ): { days: number } | { asBefore: true } | undefined {
    if (term === 'asBefore') return { asBefore: true };
    const days = StudyTerm.days(term, PAUSE_TERM);
    return days === undefined ? undefined : { days };
  }
}
