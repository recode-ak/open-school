import {
  type StreamAr,
  StreamArDef,
  StreamErrors,
  type StreamMark,
  StreamRules,
  type StudentMark,
} from '@o-scl/domain/stream';
import {
  type CoreError,
  CoreErrors,
  type DomainError,
  type ErrorOf,
  type Result,
} from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';

/** Перемена, отданная единице работы, или отказ. */
type Applied = Result<unknown, DomainError>;
type StreamBegun = ErrorOf<typeof StreamErrors.POLIS_PENDING>;
type StudentsBegun = ErrorOf<typeof StreamErrors.STUDENTS_BEGUN>;
type TitleTaken = ErrorOf<typeof StreamErrors.TITLE_TAKEN>;

/**
 * Проход в поток: действия студентов и перемены самого потока идут по одному.
 * Обе стороны долго ждут polis, и прочитанное до ожидания уже могло устареть, —
 * поэтому каждая последним делом сверяет отметки (номера версий, polis о них не
 * спрашивают) и тут же записывает своё: внутри прохода polis не ждут. Пока
 * запись начата, поток не меняется; пока начат поток, ждут действия студентов.
 *
 * @see ./stream-gate.test.ts
 */
export class StreamGate {
  constructor(
    private readonly deps: Pick<StreamDeps, 'streams' | 'students'>,
  ) {}

  /**
   * Записать действие студента; `apply` получает поток и отметки его записей,
   * какие они сейчас. `read` — поток, каким его прочитала операция: сменился —
   * он перечитывается, вне прохода и один раз.
   */
  async enter<R extends Applied>(
    read: StreamAr,
    uow: UnitOfWork,
    apply: (stream: StreamAr, marks: readonly StudentMark[]) => R,
  ): Promise<R | Result<never, CoreError | StreamBegun>> {
    const entered = await this.enterAs(read, uow, apply);
    if (entered !== 'outdated') return entered;
    const fresh = await this.deps.streams.findById(read.uuid);
    const again = fresh && (await this.enterAs(fresh, uow, apply));
    return again === undefined || again === 'outdated'
      ? StreamGate.outdated(read.uuid)
      : again;
  }

  /**
   * Записать перемену потока. `seen` — отметки его записей до их чтения:
   * изменилась хоть одна или начата новая — решение принято по устаревшему.
   * Начатую перемену так же и завершают: версия потока у неё своя.
   */
  change<R extends Applied>(
    { stream, seen }: { stream: StreamAr; seen: readonly StudentMark[] },
    uow: UnitOfWork,
    apply: () => R,
  ): Promise<R | Result<never, CoreError | StreamBegun | StudentsBegun>> {
    return this.deps.streams.exclusive(async () => {
      const marks = await this.marks(stream.uuid);
      const settled = StreamRules.rules.noBegunStudents.check({
        begun: StreamGate.begun(marks),
      });
      if (!settled.ok) return settled;
      const now = await this.mark(stream.uuid);
      const versions = new Map(seen.map((it) => [it.uuid, it.version]));
      if (now?.version !== stream.version) {
        return now?.calledAt === undefined
          ? StreamGate.outdated(stream.uuid)
          : StreamErrors.POLIS_PENDING.err();
      }
      const isSame = marks.every((it) => versions.get(it.uuid) === it.version);
      if (!isSame) return StreamGate.outdated(stream.uuid);
      return StreamGate.write(uow, apply());
    });
  }

  /**
   * Записать поток с новым названием: пока операция ждала polis, его мог взять
   * другой поток, поэтому `titleFree` сверяется ещё раз.
   */
  claimTitle<R extends Applied>(
    stream: StreamAr,
    uow: UnitOfWork,
    apply: () => R,
  ): Promise<R | Result<never, CoreError | TitleTaken>> {
    const { schoolId, title } = stream.view();
    return this.deps.streams.exclusive(async () => {
      const others = await this.others(schoolId, stream.uuid);
      const free = StreamRules.rules.titleFree.check({ title, others });
      return free.ok ? StreamGate.write(uow, apply()) : free;
    });
  }

  /** Потоки школы, кроме `streamId`, — контекст правила `titleFree`. */
  async others(
    schoolId: string,
    streamId?: string,
  ): Promise<readonly StreamMark[]> {
    const marks = await this.deps.streams.marks();
    return marks.filter(
      (it) => it.schoolId === schoolId && it.uuid !== streamId,
    );
  }

  private enterAs<R extends Applied>(
    stream: StreamAr,
    uow: UnitOfWork,
    apply: (stream: StreamAr, marks: readonly StudentMark[]) => R,
  ): Promise<R | Result<never, CoreError | StreamBegun> | 'outdated'> {
    const { uuid } = stream;
    return this.deps.streams.exclusive(async () => {
      const now = await this.mark(uuid);
      if (now?.calledAt !== undefined) return StreamErrors.POLIS_PENDING.err();
      if (now?.version !== stream.version) return 'outdated';
      return StreamGate.write(uow, apply(stream, await this.marks(uuid)));
    });
  }

  private async mark(streamId: string): Promise<StreamMark | undefined> {
    const marks = await this.deps.streams.marks();
    return marks.find((it) => it.uuid === streamId);
  }

  /** Отметки записей потока; снимаются до чтения самих записей. */
  async marks(streamId: string): Promise<readonly StudentMark[]> {
    const marks = await this.deps.students.marks();
    return marks.filter((it) => it.streamId === streamId);
  }

  /** Начатые из них — контекст правила `noBegunStudents`. */
  static begun(marks: readonly StudentMark[]): readonly StudentMark[] {
    return marks.filter(({ calledAt }) => calledAt !== undefined);
  }

  private static async write<R extends Applied>(
    uow: UnitOfWork,
    applied: R,
  ): Promise<R | Result<never, CoreError>> {
    if (!applied.ok) return applied;
    const written = await uow.commit();
    return written.ok ? applied : written;
  }

  private static outdated(uuid: string): Result<never, CoreError> {
    return CoreErrors.VERSION_CONFLICT.err({
      aggregate: StreamArDef.name,
      uuid,
    });
  }
}
