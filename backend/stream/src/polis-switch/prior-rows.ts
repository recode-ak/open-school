import { isDeepStrictEqual } from 'node:util';
import {
  StreamArDef,
  type StreamState,
  StudentArDef,
  type StudentState,
} from '@o-scl/domain/stream';
import * as v from 'valibot';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import type { StreamRows, SwitchRead } from './polis-switch.types';

type Stay = NonNullable<StudentState['stays']>[number];

/** Прежние файлы: как их прочесть без потерь и как собрать снова. */
export class PriorRows {
  /** `old` — что лежит в прежних файлах: часть полей ни в половинах, ни в polis. */
  constructor(
    private readonly schoolPolisId: string,
    private readonly old: StreamRows,
  ) {}

  /** Содержимое файлов по схеме новой версии; чего она не берёт — помеха. */
  static parsed(
    streams: unknown,
    students: unknown,
  ): { rows: StreamRows; problems: readonly string[] } {
    const problems: string[] = [];
    const rows = {
      streams: PriorRows.list('потоки', StreamArDef.state, streams, problems),
      students: PriorRows.list(
        'записи студентов',
        StudentArDef.state,
        students,
        problems,
      ),
    };
    return { rows, problems };
  }

  /**
   * Записи прежней версии. Чего она не знает, в них нет: id периода, «начато»,
   * момент первого исхода. Восстановленный период снова `unknown` — иначе
   * прежняя сверка посчитала бы ему другой id и завела второй.
   */
  back(read: SwitchRead): { rows: StreamRows; problems: readonly string[] } {
    const problems: string[] = [];
    const known = new Map(this.old.streams.map((it) => [it.uuid, it]));
    const streams = read.streams.map(({ begun: _, ...row }): StreamState => {
      const { launchedBy, completedBy } = known.get(row.uuid) ?? {};
      return {
        ...row,
        ...(launchedBy && { launchedBy }),
        ...(completedBy && { completedBy }),
      };
    });
    const students = read.students.map(
      ({ begun: _begun, firstOutcomeAt: _first, stays, ...row }) => {
        const own = stays?.map((stay) => this.stay(row, stay, problems));
        return { ...row, ...(own && { stays: own }) };
      },
    );
    return { rows: { streams, students }, problems };
  }

  private stay(
    { uuid, streamId }: Pick<StudentState, 'uuid' | 'streamId'>,
    { periodId, ...stay }: Stay,
    problems: string[],
  ): Stay {
    const ids = new DerivedPolisIds(this.schoolPolisId, streamId);
    const restored = { ...stay, came: 'unknown' as const };
    if (periodId === ids.periodId(uuid, restored)) return restored;
    if (periodId !== ids.periodId(uuid, stay)) {
      problems.push(`${uuid}: id периода не по формуле прежней версии`);
    }
    return stay;
  }

  private static list<S extends v.GenericSchema>(
    what: string,
    schema: S,
    raw: unknown,
    problems: string[],
  ): v.InferOutput<S>[] {
    if (!Array.isArray(raw)) {
      problems.push(`${what}: не список записей`);
      return [];
    }
    return raw.flatMap((row: unknown, i) => {
      const id = PriorRows.idOf(row) ?? `${what}, индекс ${i}`;
      const parsed = v.safeParse(schema, row);
      if (!parsed.success) {
        const path = parsed.issues[0] && v.getDotPath(parsed.issues[0]);
        problems.push(`${id}: не читается, поле ${path ?? '—'}`);
        return [];
      }
      const now = new Map(Object.entries(parsed.output as object));
      const lost = Object.entries(row as object)
        .filter(([name, value]) => !isDeepStrictEqual(value, now.get(name)))
        .map(([name]) => name);
      if (lost.length > 0) {
        problems.push(`${id}: новая версия потеряет поля: ${lost.join(', ')}`);
      }
      return [parsed.output];
    });
  }

  private static idOf(row: unknown): string | undefined {
    if (typeof row !== 'object' || row === null) return undefined;
    const { uuid } = row as { uuid?: unknown };
    return typeof uuid === 'string' ? uuid : undefined;
  }
}
