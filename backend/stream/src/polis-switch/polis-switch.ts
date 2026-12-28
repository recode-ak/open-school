import {
  StreamRecord,
  type StreamRecordState,
  type StreamState,
  StudentRecord,
} from '@o-scl/domain/stream';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { HalvesJsonRepo } from './halves.json-repo';
import type {
  HalfFiles,
  StreamHalves,
  StreamRows,
  SwitchComparison,
  SwitchPolis,
  SwitchRead,
  SwitchSource,
} from './polis-switch.types';
import { PriorRows } from './prior-rows';
import { SwitchCompare } from './switch-compare';

/**
 * Прежние файлы потоков (`streams.json`, `students.json`) ↔ школьные половины:
 * переход на версию, где поток живёт в polis, и возврат на `v0.35.0`. Ничего не
 * пишет: файлы — у `scripts/streams-switch.ts`. Уборка — D-DEBT-64.
 *
 * @see ./polis-switch.test.ts
 */
export class PolisSwitch {
  constructor(private readonly source: SwitchSource) {}

  /** Содержимое прежних файлов; помеха — запись, которую новая версия испортит. */
  static prior(streams: unknown, students: unknown) {
    return PriorRows.parsed(streams, students);
  }

  /** Школьные половины прежних записей. */
  async halves({ streams, students }: StreamRows): Promise<StreamHalves> {
    const { polises } = await this.polis(streams);
    const { schoolPolisId } = this.source;
    return {
      streams: streams.map((row) => PolisSwitch.half(row, polises)),
      students: students.map((row) =>
        StudentRecord.half(
          row,
          new DerivedPolisIds(schoolPolisId, row.streamId),
        ),
      ),
    };
  }

  /** Те же ли записи прочтёт новая версия из `files`. */
  async compare(
    prior: StreamRows,
    files: HalfFiles,
  ): Promise<SwitchComparison> {
    return this.compared(prior, await this.read(files));
  }

  /**
   * Записи прежней версии из половин и polis; `old` — прежние файлы, как они
   * лежат.
   */
  async back(
    files: HalfFiles,
    old: StreamRows,
  ): Promise<{ rows: StreamRows } & SwitchComparison> {
    const read = await this.read(files);
    if (read.problems.length > 0) {
      const { streams, students, problems } = read;
      return { rows: { streams, students }, differences: [], problems };
    }
    const { schoolPolisId } = this.source;
    const { rows, problems } = new PriorRows(schoolPolisId, old).back(read);
    const { differences, ...compared } = await this.compared(rows, read);
    return {
      rows,
      differences,
      problems: [...problems, ...compared.problems],
    };
  }

  private async compared(
    prior: StreamRows,
    read: SwitchRead,
  ): Promise<SwitchComparison> {
    const polis = await this.polis(prior.streams);
    return new SwitchCompare(this.source, polis).run(prior, read);
  }

  private async polis(streams: readonly StreamState[]): Promise<SwitchPolis> {
    const { reader } = this.source;
    const ids = streams.map(({ uuid }) => uuid);
    const [polises, participants] = await Promise.all([
      reader.polises(ids),
      reader.participants(ids),
    ]);
    return { polises, participants };
  }

  private read(files: HalfFiles): Promise<SwitchRead> {
    return new HalvesJsonRepo(files, this.source).read();
  }

  /**
   * Половина потока. Момента завершения прошлый поток не помнит: день — из
   * polis, куда его записал перенос, иначе — последняя перемена потока.
   */
  private static half(
    row: StreamState,
    polises: SwitchPolis['polises'],
  ): StreamRecordState {
    const { uuid, status, updatedAt } = row;
    const isOver = status === 'completed' || status === 'archived';
    if (!isOver || row.completedAt !== undefined) return StreamRecord.half(row);
    const day = polises.get(uuid)?.closed?.happened?.day;
    const completedAt = day === undefined ? updatedAt : Date.parse(day);
    return StreamRecord.half({ ...row, completedAt });
  }
}
