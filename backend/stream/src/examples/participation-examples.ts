import { OpenEnrollmentUcDef, PolisErrors } from '@o-scl/domain/polis/contract';
import {
  StreamPolisMoves,
  type StreamPolisStep,
  StudentAr,
  StudentArDef,
  StudentRecord,
} from '@o-scl/domain/stream';
import { SystemCaller, UserCaller } from 'dmg-core';
import {
  type AppContext,
  JsonFile,
  type ModuleFacades,
  Trace,
} from 'dmg-core/app';
import * as v from 'valibot';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { StreamPolisSteps } from '../polis/stream-polis-steps';
import type { StreamRepo } from '../stream/stream.repo';

const NAME = 'participationExamples';
const FROM = { kind: 'app', module: 'stream', name: NAME } as const;
const Rows = v.array(StudentArDef.state);

/** Откуда берутся примеры и куда заносятся. */
type Source = {
  /** Прежний файл записей целиком: только читается. */
  readonly studentsPath: string;
  /** Файл школьных половин: каждый запуск переписывает его заново. */
  readonly halvesPath: string;
  readonly streams: Pick<StreamRepo, 'findAll'>;
  readonly schoolId: string;
  readonly schoolPolisId: string;
  readonly facades: ModuleFacades;
  readonly logger: AppContext['logger'];
};

/**
 * Участие студентов мира, у которого сервиса polis нет: полисы в памяти знают
 * только компании и людей, поэтому приходы, уходы и исходы заносятся теми же
 * операциями, что и живые, но от имени приложения: кто записался сам и кто
 * поставил исход, polis такого мира не помнит. Отказ примеру — в журнал:
 * остальной мир работает.
 *
 * @see runners/assembly/tests/open-school-app.examples.test.ts
 */
export class ParticipationExamples {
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
    const { studentsPath, halvesPath, schoolPolisId } = this.source;
    const rows = v.parse(Rows, (await new JsonFile(studentsPath).read()) ?? []);
    const halves = [];
    for (const row of rows) {
      const ids = new DerivedPolisIds(schoolPolisId, row.streamId);
      await this.enter(StudentAr.restore(row), ids);
      halves.push(StudentRecord.half(row, ids));
    }
    await this.openEnrollments();
    await new JsonFile(halvesPath).write(halves);
  }

  /**
   * В поток с набором записываются сами: в polis он тоже открыт. Открывает
   * ментор — приложению без человека polis этого не даёт.
   */
  private async openEnrollments(): Promise<void> {
    const { streams, schoolId, schoolPolisId, facades } = this.source;
    const open = await streams.findAll({ schoolId, status: 'enrollment' });
    for (const stream of open) {
      const { polisId } = new DerivedPolisIds(schoolPolisId, stream.uuid);
      const res = await facades.call(
        OpenEnrollmentUcDef,
        { polisId },
        new SystemCaller(FROM, new UserCaller({ uuid: stream.mentorId() })),
        this.trace,
      );
      // Поток завели после старта: в polis его принесёт сверка
      if (res.ok || res.error.code === PolisErrors.NOT_FOUND.code) continue;
      this.report({ streamId: stream.uuid, error: res.error });
    }
  }

  private async enter(student: StudentAr, ids: DerivedPolisIds) {
    const { facades } = this.source;
    // Шаги без `by` — все от приложения: другого вызывающего здесь не бывает
    const steps = new StreamPolisSteps((def, input) =>
      facades.call(def, input, this.app, this.trace),
    );
    const outcome = await steps.perform(
      this.participation(student, ids),
      this.app,
    );
    if (outcome.kind !== 'done') {
      this.report({ studentId: student.uuid, outcome });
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
