import type { StreamAr } from './stream/stream.ar';
import type { StreamPolis } from './stream/stream-record.types';
import type {
  StreamPolisIds,
  StreamPolisPlan,
  StreamPolisStep,
} from './stream-polis.types';
import { StreamPolisOrganizers } from './stream-polis-organizers';
import { StreamPolisResult } from './stream-polis-result';
import { StreamPolisSummary } from './stream-polis-summary';
import type { StudentAr } from './student/student.ar';

type Source = {
  readonly ids: Pick<StreamPolisIds, 'parentId' | 'polisId' | 'projectId'>;
  /** Имя полиса и проекта — нужно только при создании. */
  readonly name: string;
  /** Записи потока — нужны только при завершении. */
  readonly students: readonly StudentAr[];
  /** Кто уже ведёт полис; остальные сначала входят. */
  readonly organizers: ReadonlySet<string>;
};

/**
 * Начатое действие с потоком (`StreamAr.begun`) — шагами polis. Id и автор —
 * из «начатого», поэтому повтор даёт те же шаги.
 *
 * @see ./stream-polis-acts.test.ts
 */
export class StreamPolisActs {
  private readonly organizers: StreamPolisOrganizers;

  constructor(private readonly source: Source) {
    const { ids, organizers } = source;
    this.organizers = new StreamPolisOrganizers(ids.polisId, organizers);
  }

  /** `undefined` — ничего не начато. */
  of(stream: StreamAr): StreamPolisPlan | undefined {
    const begun = stream.begun();
    if (begun === undefined) return undefined;
    const { by, action } = begun;
    const { polisId, projectId } = this.source.ids;
    switch (action) {
      case 'create':
        return { steps: this.found(stream, by), decisive: 'foundPolis' };
      case 'activate':
        return this.closing({
          name: 'closeEnrollment',
          by,
          input: { polisId },
        });
      case 'complete': {
        const words = new StreamPolisSummary(this.source.students).text();
        return this.closing({
          name: 'completeProject',
          by,
          input: { projectId, words },
        });
      }
    }
  }

  /**
   * Записано ли начатое в polis — по самому полису: отказ на повторе говорит
   * лишь о том, что не записал этот вызов.
   */
  static isRecorded(
    stream: StreamAr,
    polis: Pick<StreamPolis, 'enrollmentOpen' | 'closed'> | undefined,
  ): boolean {
    const begun = stream.begun();
    if (begun === undefined || polis === undefined) return false;
    switch (begun.action) {
      case 'create':
        return true;
      case 'activate':
        return !polis.enrollmentOpen;
      case 'complete':
        return polis.closed !== undefined;
    }
  }

  /** Основатель полиса — его организатор: входить ему не нужно. */
  private found(stream: StreamAr, by: string): readonly StreamPolisStep[] {
    const { ids, name } = this.source;
    const { parentId, polisId, projectId } = ids;
    return [
      {
        name: 'foundPolis',
        by,
        input: {
          polisId,
          parentId,
          kind: 'project',
          name,
          leaderId: by,
          basis: 'Поток открыт в школе',
          ownerApp: 'open-school',
        },
      },
      {
        name: 'createProject',
        by,
        input: {
          projectId,
          polisId: parentId,
          ownPolisId: polisId,
          name,
          result: new StreamPolisResult(stream).text(),
        },
      },
      { name: 'openEnrollment', by, input: { polisId } },
    ];
  }

  /** Действие в одну запись: она и решает. */
  private closing(step: StreamPolisStep & { by: string }): StreamPolisPlan {
    const steps = this.organizers.steps(step.by, step);
    return { steps, decisive: step.name };
  }
}
