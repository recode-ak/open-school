import { createHash } from 'node:crypto';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { OldTask } from './tasks-move.types';

/** Только то, что читает перенос; прочее в записи остаётся как было. */
const Rows = v.array(
  v.looseObject({
    uuid: v.string(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
    version: v.optional(v.number()),
    kind: v.string(),
    key: v.string(),
    refs: v.record(v.string(), v.string()),
    executorId: v.string(),
    status: v.picklist(['open', 'closed']),
    expiresAt: v.optional(v.number()),
    remindedAt: v.optional(v.number()),
  }),
);

/** Прежний файл задач школы; файла нет — задач не было. */
export class OldTasksFile {
  private readonly file: JsonFile;

  constructor(path: string) {
    this.file = new JsonFile(path);
  }

  async rows(): Promise<readonly OldTask[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }

  /** По ней видно, что файл с тех пор писали, — значит, бот работал. */
  async sum(): Promise<string> {
    const text = JSON.stringify(await this.rows());
    return createHash('sha256').update(text).digest('hex');
  }

  write(rows: readonly OldTask[]): Promise<void> {
    return this.file.write(rows);
  }
}
