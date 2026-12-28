import {
  type StreamAr,
  StreamArDef,
  type StreamErrors,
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
type StudentsBegun = ErrorOf<typeof StreamErrors.STUDENTS_BEGUN>;

/**
 * Проход в поток: действия студентов и перемены самого потока идут по одному.
 * Обе стороны долго ждут polis, и прочитанное до ожидания уже могло устареть, —
 * поэтому каждая последним делом перечитывает другую и тут же записывает своё:
 * внутри прохода polis не ждут. Пока запись начата, поток не меняется.
 *
 * @see ./stream-gate.test.ts
 */
export class StreamGate {
  constructor(
    private readonly deps: Pick<StreamDeps, 'streams' | 'students'>,
  ) {}

  /**
   * Записать действие студента; `apply` получает поток и отметки его записей,
   * какие они сейчас.
   */
  enter<R extends Applied>(
    streamId: string,
    uow: UnitOfWork,
    apply: (stream: StreamAr, marks: readonly StudentMark[]) => R,
  ): Promise<R | Result<never, CoreError>> {
    const { streams } = this.deps;
    return streams.exclusive(async () => {
      const stream = await streams.findById(streamId);
      if (stream === undefined) return StreamGate.outdated(streamId);
      return StreamGate.write(uow, apply(stream, await this.marks(streamId)));
    });
  }

  /**
   * Записать перемену потока. `seen` — отметки его записей до их чтения:
   * изменилась хоть одна или начата новая — решение принято по устаревшему.
   */
  change<R extends Applied>(
    { stream, seen }: { stream: StreamAr; seen: readonly StudentMark[] },
    uow: UnitOfWork,
    apply: () => R,
  ): Promise<R | Result<never, CoreError | StudentsBegun>> {
    const { streams } = this.deps;
    return streams.exclusive(async () => {
      const marks = await this.marks(stream.uuid);
      const settled = StreamRules.rules.noBegunStudents.check({
        begun: StreamGate.begun(marks),
      });
      if (!settled.ok) return settled;
      const now = await streams.findById(stream.uuid);
      const versions = new Map(seen.map((it) => [it.uuid, it.version]));
      const isSame =
        now?.version === stream.version &&
        marks.every((it) => versions.get(it.uuid) === it.version);
      if (!isSame) return StreamGate.outdated(stream.uuid);
      return StreamGate.write(uow, apply());
    });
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
