import {
  PauseEndedAnswer,
  ReturnSessionUcDef,
  SchoolDay,
  SessionSwitchDcs,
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
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = {
  readonly student: StudentAr;
  /** Чьи дела меняет занятие: ментор и полис — его. */
  readonly stream: StreamAr;
};

/** Другие записи человека — кандидаты на закрытие занятия (D-OS-15). */
type Fetched = {
  readonly others: readonly StudentAr[];
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};
type Input = ParsedInputOf<typeof ReturnSessionUcDef>;

export class ReturnSessionUc extends UseCaseFromDef<
  typeof ReturnSessionUcDef,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ReturnSessionUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ studentId, streamId }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return StudentErrors.NOT_FOUND.err();
    return ok({ student, stream });
  }

  /** Записи человека без целевой читаются в `fetch` — после права: постороннему они не нужны. */
  protected override async fetch(_: Input, { student }: Loaded) {
    const owned = await this.resolve.students.findByUser(student.view().userId);
    const others = owned.filter((it) => it.uuid !== student.uuid);
    const closing = others.filter((it) => it.hasOpenSession());
    return ok({ others, touched: [student, ...closing] });
  }

  /** D-15: UoW пишет по очереди — сначала закрываемые, потом целевая. */
  protected async execute(
    _: Input,
    { student, stream, others }: Loaded & Fetched,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const before = student.copy();
    const done = new SessionSwitchDcs(student, others).returnSession(
      this.now(),
    );
    if (!done.ok) return done;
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
    for (const changed of done.value.changed) {
      uow.register(changed, this.resolve.students);
    }
    uow.register(student, this.resolve.students);
    const day = new SchoolDay(this.resolve.schoolZone);
    return ok(new PauseEndedAnswer(day).of(done.value.answer));
  }
}
