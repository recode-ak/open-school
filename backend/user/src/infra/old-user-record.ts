/**
 * Запись `users.json` прежнего вида — с ключом `roles`: роль автора и личка
 * лежат в ней, а не у участника. Признак — в сырой строке файла: схема ключ
 * отбрасывает. Временно, до переноса записей: долг — в `docs/roadmap/debt/code.md`.
 */
export class OldUserRecord {
  private constructor() {}

  static is(row: unknown): boolean {
    return typeof row === 'object' && row !== null && 'roles' in row;
  }

  /** Сколько прежних в содержимом файла; файла нет или это не список — ни одной. */
  static count(rows: unknown): number {
    return Array.isArray(rows)
      ? rows.filter((row) => OldUserRecord.is(row)).length
      : 0;
  }
}
