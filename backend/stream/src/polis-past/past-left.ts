import type { StudentAr } from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';

const Rows = v.record(v.pipe(v.string(), v.uuid()), v.number());

/**
 * Моменты ухода из прежних копий данных: `{ "<uuid записи>": <мс> }`. Массовая
 * правка 2026-12-06 затёрла их в самих записях.
 */
export class PastLeft {
  /** Файла нет — уходы берутся по самим записям. */
  constructor(private readonly path: string | undefined) {}

  /** Файл не читается, не по форме или называет чужую запись — исключение. */
  async read(
    students: readonly StudentAr[],
  ): Promise<ReadonlyMap<string, Timestamp>> {
    const { path } = this;
    if (path === undefined) return new Map();
    const rows = v.safeParse(Rows, await new JsonFile(path).read());
    if (!rows.success) {
      throw new Error(`${path}: нужен файл { "<uuid записи>": <мс> }`);
    }
    const left = new Map(Object.entries(rows.output));
    const known = new Set(students.map(({ uuid }) => uuid));
    const alien = [...left.keys()].filter((it) => !known.has(it));
    if (alien.length > 0) {
      throw new Error(`${path}: записей нет в школе: ${alien.join(', ')}`);
    }
    return left;
  }
}
