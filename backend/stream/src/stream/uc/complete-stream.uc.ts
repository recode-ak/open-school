import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import {
  CompleteStreamUcDef,
  REVIEW_TASK_PREFIX,
  STREAM_TASK_KINDS,
  STUDY_LESSON,
  type StreamAr,
  StreamErrors,
  StreamMembersDqs,
  type StreamModuleDef,
  type StreamStudentFact,
  type StudentAr,
  type StudentMark,
} from '@o-scl/domain/stream';
import {
  type Caller,
  type CoreError,
  CoreErrors,
  type DomainError,
  type ErrorOf,
  err,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { StreamPolisAct } from '../../polis/stream-polis-act';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamGate } from '../stream-gate';

type Loaded = { readonly stream: StreamAr };

type Fetched = {
  /** Факты студентов — контекст правила `studentsSettled`. */
  readonly students: readonly StreamStudentFact[];
  /** Сами записи: их исходы — слова завершённого проекта в polis. */
  readonly records: readonly StudentAr[];
  /** Записи потока, чьё действие ещё у polis, — контекст правила. */
  readonly begun: readonly StudentMark[];
  /** Отметки записей до их чтения. */
  readonly seen: readonly StudentMark[];
};

type Input = ParsedInputOf<typeof CompleteStreamUcDef>;

/**
 * Завершение потока вместе с его проектом в polis (`StreamPolisAct`): слова
 * проекта — по исходам студентов, поэтому изменись хоть одна запись после
 * чтения — завершение отказывает.
 *
 * Открытое дело держит проект, поэтому своё последнее — «Завершить поток» и
 * дела с вышедшим сроком — школа закрывает заранее, под замком `tasks`: сверка,
 * идущая рядом, вернула бы их.
 *
 * @see ./complete-stream.uc.test.ts
 */
export class CompleteStreamUc extends UseCaseFromDef<
  typeof CompleteStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CompleteStreamUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    return stream
      ? ok({ stream })
      : err(StreamErrors.NOT_FOUND.make({ streamId }));
  }

  /** Студенты — свой репозиторий, не чужой модуль: спрашиваем после права. */
  protected override async fetch({ streamId }: Input, { stream }: Loaded) {
    const seen = await new StreamGate(this.resolve).marks(streamId);
    const students = await this.resolve.students.findByStream(streamId);
    return ok({
      students: new StreamMembersDqs(stream, students).facts(),
      records: students,
      begun: StreamGate.begun(seen),
      seen,
    });
  }

  protected async execute(
    _: Input,
    { stream, records: students, seen }: Loaded & Fetched,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const at = this.now();
    const cleared = await this.clear(stream.uuid, at, caller, trace);
    if (!cleared.ok) return cleared;
    const act = new StreamPolisAct({
      op: this,
      deps: this.resolve,
      caller,
      trace,
      createUow: () => this.createUow(trace),
    });
    const by = this.subject(caller).uuid;
    const settled = { students, seen };
    const completed = await act.change(
      { action: 'complete', stream, by, settled },
      at,
      uow,
    );
    return completed.ok ? ok({}) : completed;
  }

  /**
   * Закрывает последние дела потока. Держит его что-то ещё — не трогает ничего:
   * завершить не выйдет. Держат одни отзывы — отказ о них, иначе что именно
   * мешает, скажет сам polis: внутри бывают и дела, которых школа не открывала.
   * Уроки не в счёт: их закрывает вместе с целями само завершение.
   */
  private async clear(
    streamId: string,
    at: Timestamp,
    caller: Caller<StreamUser>,
    trace: Trace,
  ): Promise<
    Result<void, CoreError | ErrorOf<typeof StreamErrors.REVIEWS_OPEN>>
  > {
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const input = { app: SCHOOL_APP };
    const open = await this.call(ListAppTasksUcDef, input, caller, trace);
    if (!open.ok) return this.silent(open.error);
    const holding = open.value.filter(
      ({ polis, app }) =>
        polis.polisId === polisId && app?.kind !== STUDY_LESSON,
    );
    const last = holding.flatMap(({ app }) => {
      const outcome = app && CompleteStreamUc.outcomeOf(app, at);
      return outcome ? [{ kind: app.kind, key: app.key, outcome }] : [];
    });
    const awaited = holding.filter(
      ({ app }) => !app || !CompleteStreamUc.outcomeOf(app, at),
    );
    if (awaited.length > 0) {
      return awaited.every(({ app }) =>
        app?.kind.startsWith(REVIEW_TASK_PREFIX),
      )
        ? StreamErrors.REVIEWS_OPEN.err()
        : ok();
    }
    for (const task of last) {
      const closed = await this.call(CloseAppTaskUcDef, task, caller, trace);
      if (!closed.ok) return this.silent(closed.error);
    }
    return ok();
  }

  /** Чем кончается дело вместе с потоком; нет — его ещё ждут. */
  private static outcomeOf(
    { kind, expiresAt }: { kind: string; expiresAt?: Timestamp | undefined },
    at: Timestamp,
  ) {
    if (kind === STREAM_TASK_KINDS.completable) return 'done' as const;
    return expiresAt !== undefined && expiresAt <= at
      ? ('expired' as const)
      : undefined;
  }

  /** Человеку причина одна — «не отвечает»; настоящая, если другая, — в журнал. */
  private silent({ code }: DomainError) {
    if (code !== CoreErrors.SERVICE_UNAVAILABLE.code) {
      const text = 'polis отказал в делах потока — завершить не вышло';
      this.resolve.app.logger.error(this.def.name, text, { code });
    }
    return err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }));
  }
}
