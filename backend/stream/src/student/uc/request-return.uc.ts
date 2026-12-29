import {
  OwnStudentDqs,
  RequestReturnUcDef,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
  StudentRules,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentCommandTasks } from '../../app-tasks/student-command-tasks';
import { StreamGate } from '../../stream/stream-gate';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — контекст Policy `isSelf` и правила «поток идёт»: запись и поток. */
type Loaded = {
  readonly student: StudentAr;
  readonly stream: StreamAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};
type Input = ParsedInputOf<typeof RequestReturnUcDef>;

/**
 * Просьба ушедшего вернуться: запись — по входу (чужая — отказ Policy), и она
 * же должна быть своей самой новой в потоке (`OwnStudentDqs` — та же, что
 * видит карточка); иначе — «записи нет». Можно ли просить — `StudentAr`,
 * идёт ли поток — правило Def, перед записью ещё раз: пока читали записи,
 * поток могли завершить, а ждущая просьба осталась бы в нём без решения.
 */
export class RequestReturnUc extends UseCaseFromDef<
  typeof RequestReturnUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(RequestReturnUcDef, deps, module);
  }

  /** Дела людей меняет и сверка: пока операция не записана, та ждёт. */
  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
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
    { streamId }: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const at = this.now();
    const own = await this.resolve.students.findByUser(student.view().userId);
    if (new OwnStudentDqs(own).inStream(streamId)?.uuid !== student.uuid) {
      return StudentErrors.NOT_FOUND.err();
    }
    const after = student.copy();
    const asked = after.requestReturn(at);
    if (!asked.ok) return asked;
    const followed = await new StudentCommandTasks({
      op: this,
      deps: this.resolve,
      caller,
      trace,
    }).follow({
      ...{ stream, before: student, after },
      by: this.subject(caller).uuid,
    });
    if (!followed.ok) return followed;
    return new StreamGate(this.resolve).enter(stream, uow, (now) => {
      const running = StudentRules.rules.streamRunningForReturn.check({
        stream: now,
      });
      if (!running.ok) return running;
      const requested = student.requestReturn(at);
      if (!requested.ok) return requested;
      uow.register(student, this.resolve.students);
      return ok({});
    });
  }
}
