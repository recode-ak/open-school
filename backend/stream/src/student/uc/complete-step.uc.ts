import {
  CompleteStepUcDef,
  StepCompletionDcs,
  type StepCompletionError,
  type StreamAr,
  StreamArDef,
  StreamErrors,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
} from '@o-scl/domain/stream';
import {
  type Caller,
  type CoreError,
  CoreErrors,
  err,
  ok,
  type Result,
} from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { StudentPolisAct } from '../../polis/student-polis-act';
import { StreamGate } from '../../stream/stream-gate';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = {
  readonly student: StudentAr;
  readonly stream: StreamAr;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};
type Input = ParsedInputOf<typeof CompleteStepUcDef>;

export class CompleteStepUc extends UseCaseFromDef<
  typeof CompleteStepUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CompleteStepUcDef, deps, module);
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

  /**
   * Следующий шаг — по потоку, какой он сейчас: пока читали участников и полис,
   * его могли обновить, и прежний состав выдал бы уже снятый шаг. Конец урока
   * идёт через polis, шаг внутри урока — нет; из-за обновления стало наоборот —
   * конфликт, пусть нажмут ещё раз. Очередь `tasks` — только концу урока: шаг
   * внутри него дел не меняет, простой снят началом занятия.
   */
  protected async execute(
    { stepId }: Input,
    { student, stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const at = this.now();
    const act = new StudentPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    /** Чем кончится шаг в потоке `now` — на копии записи. */
    const attempt = (now: StreamAr) => {
      const after = student.copy();
      const done = new StepCompletionDcs(now, after).completeStep(stepId, at);
      if (!done.ok) return done;
      const movesLesson = act.movesLesson(now, student, after);
      return ok({ result: done.value, movesLesson });
    };
    const first = attempt(stream);
    if (!first.ok) return first;
    let { result } = first.value;
    const { movesLesson } = first.value;
    const admit = (
      now: StreamAr,
    ): Result<void, StepCompletionError | CoreError> => {
      const again = attempt(now);
      if (!again.ok) return again;
      if (again.value.movesLesson !== movesLesson) {
        const { uuid } = now;
        const aggregate = StreamArDef.name;
        return CoreErrors.VERSION_CONFLICT.err({ aggregate, uuid });
      }
      result = again.value.result;
      return ok();
    };
    if (!movesLesson) {
      const entered = await new StreamGate(this.resolve).enter(
        stream,
        uow,
        (now) => {
          const admitted = admit(now);
          if (!admitted.ok || result.level === 'already_completed') {
            return admitted;
          }
          const done = new StepCompletionDcs(now, student).completeStep(
            stepId,
            at,
          );
          if (!done.ok) return done;
          uow.register(student, this.resolve.students);
          return ok();
        },
      );
      return entered.ok ? ok(result) : entered;
    }
    const polis = await act.open(stream);
    if (!polis.ok) return polis;
    const begun = student.beginStep(stepId, at);
    if (!begun.ok) return begun;
    const done = await this.resolve.taskTurns.run('tasks', () =>
      act.perform({ stream, student, polis: polis.value }, uow, { admit }),
    );
    return done.ok ? ok(result) : done;
  }
}
