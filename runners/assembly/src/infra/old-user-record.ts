/**
 * Запись `users.json` прежнего вида — с ключом `roles`: роли и личка лежат в ней,
 * а не у участника. Ключ `admin` — тоже: он был в этом виде до выпуска, и читать
 * такую запись как новую значило бы молча снять модератора. Признак — в сырой
 * строке файла: схема ключи отбрасывает. Временно, до переноса записей: долг — в
 * `docs/roadmap/debt/code.md`.
 */
export class OldUserRecord {
  /** Куда переезд откладывает прежний файл людей: он есть — люди уже в сервисе. */
  static readonly MOVED_FILE = 'users/users-v0.31.0.json';

  private constructor() {}

  static is(row: unknown): boolean {
    return (
      typeof row === 'object' &&
      row !== null &&
      ('roles' in row || 'admin' in row)
    );
  }

  /** Сколько прежних в содержимом файла; файла нет или это не список — ни одной. */
  static count(rows: unknown): number {
    return Array.isArray(rows)
      ? rows.filter((row) => OldUserRecord.is(row)).length
      : 0;
  }
}
