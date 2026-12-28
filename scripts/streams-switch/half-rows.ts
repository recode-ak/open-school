import type { HalfRow } from './streams-switch.types';

/** Записи одного файла потоков — прежнего или половины — по их версиям. */
export class HalfRows {
  constructor(private readonly rows: readonly HalfRow[]) {}

  /** Содержимое файла; не список записей — `undefined`. */
  static of(text: string): HalfRows | undefined {
    try {
      const rows: unknown = JSON.parse(text);
      if (!Array.isArray(rows)) return undefined;
      return new HalfRows(rows.filter((it) => it !== null));
    } catch {
      return undefined;
    }
  }

  /**
   * Сколько записей здесь писали после того, как файлы разошлись. Решает версия:
   * момент перемены бывает задним числом. Версии равны, а моменты разные — запись
   * правили в обоих файлах.
   */
  ahead(than: HalfRows): number {
    const known = new Map(than.rows.map((it) => [it.uuid, it]));
    return this.rows.filter(({ uuid, updatedAt, version = 0 }) => {
      const other = known.get(uuid);
      if (other === undefined) return true;
      const step = version - (other.version ?? 0);
      return step > 0 || (step === 0 && updatedAt !== other.updatedAt);
    }).length;
  }
}
