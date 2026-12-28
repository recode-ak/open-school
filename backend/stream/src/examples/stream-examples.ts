import {
  StreamAr,
  StreamArDef,
  StreamPolisMoves,
  StreamPolisResult,
  type StreamPolisStep,
  StreamPolisSummary,
  StreamRecord,
  type StreamRecordState,
  type StreamState,
  StudentAr,
  StudentArDef,
  StudentRecord,
} from '@o-scl/domain/stream';
import { SystemCaller } from 'dmg-core';
import {
  type AppContext,
  JsonFile,
  type ModuleFacades,
  Trace,
} from 'dmg-core/app';
import * as v from 'valibot';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { StreamPolisSteps } from '../polis/stream-polis-steps';

const NAME = 'streamExamples';
const FROM = { kind: 'app', module: 'stream', name: NAME } as const;
const StreamRows = v.array(StreamArDef.state);
const StudentRows = v.array(StudentArDef.state);

type Files = {
  /** Прежний файл целиком: только читается. */
  readonly from: string;
  /** Файл школьных половин: каждый запуск переписывает его заново. */
  readonly halves: string;
};

/** Откуда берутся примеры и куда заносятся. */
type Source = {
  readonly streams: Files;
  readonly students: Files;
  readonly schoolPolisId: string;
  readonly facades: ModuleFacades;
  readonly logger: AppContext['logger'];
};

/**
 * Потоки и студенты мира, у которого сервиса polis нет: полисы в памяти знают
 * только компании и людей, поэтому остальное заносится теми же операциями, что
 * и живое. Проект и набор — от имени ментора: приложению без человека polis
 * этого не даёт; приходы, уходы и исходы — от имени приложения: кто записался
 * сам и кто поставил исход, polis такого мира не помнит. Отказ примеру — в
 * журнал: остальной мир работает. Файлы читает сам: репозитории ждут его.
 *
 * @see runners/assembly/tests/open-school-app.examples.test.ts
 */
export class StreamExamples {
  private readonly app = new SystemCaller(FROM);
  private readonly trace = Trace.forJob({ name: NAME });
  private seeding: Promise<void> | undefined;

  constructor(private readonly source: Source) {}

  /** Примеры занесены; заносит первый вызов, остальные ждут его. */
  seeded(): Promise<void> {
    this.seeding ??= this.seed();
    return this.seeding;
  }

  private async seed(): Promise<void> {
    const { streams, students, schoolPolisId } = this.source;
    const streamRows = v.parse(StreamRows, await this.read(streams));
    const studentRows = v.parse(StudentRows, await this.read(students));
    for (const row of streamRows) {
      const own = studentRows.filter((it) => it.streamId === row.uuid);
      await this.enter(
        StreamAr.restore(row),
        own.map((it) => StudentAr.restore(it)),
      );
    }
    await new JsonFile(streams.halves).write(
      streamRows.map(StreamExamples.half),
    );
    await new JsonFile(students.halves).write(
      studentRows.map((row) =>
        StudentRecord.half(
          row,
          new DerivedPolisIds(schoolPolisId, row.streamId),
        ),
      ),
    );
  }

  private async read({ from }: Files): Promise<unknown> {
    return (await new JsonFile(from).read()) ?? [];
  }

  /** Момента завершения прежний поток мог не помнить: он не позже этой перемены. */
  private static half(row: StreamState): StreamRecordState {
    const { status, completedAt = row.updatedAt } = row;
    const isOver = status === 'completed' || status === 'archived';
    return StreamRecord.half(isOver ? { ...row, completedAt } : row);
  }

  /** Поток по порядку его жизни: в закрытый полис участие уже не внести. */
  private async enter(
    stream: StreamAr,
    students: readonly StudentAr[],
  ): Promise<void> {
    const { uuid: streamId } = stream;
    const ids = new DerivedPolisIds(this.source.schoolPolisId, streamId);
    await this.perform([this.project(stream, ids)], { streamId });
    for (const student of students) {
      const meta = { studentId: student.uuid };
      await this.perform(this.participation(student, ids), meta);
    }
    await this.perform(this.stage(stream, students, ids), { streamId });
  }

  private async perform(
    steps: readonly StreamPolisStep[],
    meta: Record<string, string>,
  ): Promise<void> {
    const { facades } = this.source;
    const act = new StreamPolisSteps((def, input, by = this.app) =>
      facades.call(def, input, new SystemCaller(FROM, by.person()), this.trace),
    );
    const outcome = await act.perform(steps, this.app);
    if (outcome.kind !== 'done') this.report({ ...meta, outcome });
  }

  private project(stream: StreamAr, ids: DerivedPolisIds): StreamPolisStep {
    const { parentId, polisId, projectId } = ids;
    return {
      name: 'createProject',
      by: stream.mentorId(),
      input: {
        projectId,
        polisId: parentId,
        ownPolisId: polisId,
        name: stream.view().title,
        result: new StreamPolisResult(stream).text(),
      },
    };
  }

  /** Полис в памяти открыт, набор закрыт: такой и есть у идущего потока. */
  private stage(
    stream: StreamAr,
    students: readonly StudentAr[],
    { polisId, projectId }: DerivedPolisIds,
  ): readonly StreamPolisStep[] {
    const by = stream.mentorId();
    switch (stream.view().status) {
      case 'enrollment':
        return [{ name: 'openEnrollment', by, input: { polisId } }];
      case 'active':
        return [];
      case 'completed':
      case 'archived': {
        const words = new StreamPolisSummary(students).text();
        return [{ name: 'completeProject', by, input: { projectId, words } }];
      }
    }
  }

  private report(meta: Record<string, unknown>): void {
    this.source.logger.warn(NAME, 'Пример не занесён в polis', meta);
  }

  private participation(
    student: StudentAr,
    ids: DerivedPolisIds,
  ): readonly StreamPolisStep[] {
    const { userId: personId, uuid } = student.view();
    const { polisId } = ids;
    const moves = new StreamPolisMoves(polisId, personId);
    const steps: StreamPolisStep[] = [];
    for (const own of student.stays()) {
      const periodId = own.periodId ?? ids.periodId(uuid, own);
      steps.push(moves.come({ ...own, came: 'self', periodId }, false));
      if (own.gone === undefined) continue;
      const { at, idleDays } = own.gone;
      const gone = {
        at,
        by: 'platform' as const,
        ...(idleDays && { idleDays }),
      };
      steps.push(moves.leave({ ...own, periodId }, gone));
    }
    const outcome = student.outcome()?.outcome;
    if (outcome === undefined) return steps;
    const { label } = StudentArDef.statuses[outcome];
    const input = { polisId, personId, outcome: label, basis: 'Пример' };
    return [...steps, { name: 'setOutcome', input }];
  }
}
