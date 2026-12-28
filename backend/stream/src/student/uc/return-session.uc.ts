import {
  PauseEndedAnswer,
  ReturnSessionUcDef,
  SchoolDay,
  SessionSwitchDcs,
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

  protected async load({ studentId, streamId }: Input) {
    const student = await this.resolve.students.findById(studentId);
    if (!student?.belongsToStream(streamId)) {
      return StudentErrors.NOT_FOUND.err();
    }
    return ok({ student });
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
    { student, others }: Loaded & Fetched,
    uow: UnitOfWork,
  ) {
    const done = new SessionSwitchDcs(student, others).returnSession(
      this.now(),
    );
    if (!done.ok) return done;
    for (const changed of done.value.changed) {
      uow.register(changed, this.resolve.students);
    }
    uow.register(student, this.resolve.students);
    const day = new SchoolDay(this.resolve.schoolZone);
    return ok(new PauseEndedAnswer(day).of(done.value.answer));
  }
}
