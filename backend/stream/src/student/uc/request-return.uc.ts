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
import { err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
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
  ) {
    const own = await this.resolve.students.findByUser(student.view().userId);
    if (new OwnStudentDqs(own).inStream(streamId)?.uuid !== student.uuid) {
      return StudentErrors.NOT_FOUND.err();
    }
    return new StreamGate(this.resolve).enter(stream, uow, (now) => {
      const running = StudentRules.rules.streamRunningForReturn.check({
        stream: now,
      });
      if (!running.ok) return running;
      const requested = student.requestReturn(this.now());
      if (!requested.ok) return requested;
      uow.register(student, this.resolve.students);
      return ok({});
    });
  }
}
