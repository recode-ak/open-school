import { join } from 'node:path';
import { STREAM_RECORDS_FILE, STUDENT_RECORDS_FILE } from '@o-scl/assembly';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';

const Rows = v.array(
  v.object({
    uuid: v.string(),
    streamId: v.optional(v.string()),
    begun: v.optional(v.object({ action: v.string() })),
  }),
);

/**
 * Действия, начатые в polis и не доведённые: бота остановили посередине. Их дел
 * сверки школы не называют — ждут исхода, — и перенос потерял бы их молча, а
 * новая версия открыла бы громко. Доводит только работающий бот.
 *
 * @see ./begun-records.test.ts
 */
export class BegunRecords {
  constructor(private readonly dbDir: string) {}

  async lines(): Promise<readonly string[]> {
    const rows = [
      ...(await this.rows(STREAM_RECORDS_FILE)),
      ...(await this.rows(STUDENT_RECORDS_FILE)),
    ];
    return rows.flatMap(({ uuid, streamId, begun }) => {
      if (begun === undefined) return [];
      const what =
        streamId === undefined
          ? `поток ${uuid}`
          : `запись ${uuid} потока ${streamId}`;
      return [`${what}: начато ${begun.action}`];
    });
  }

  private async rows(file: string) {
    const raw = await new JsonFile(join(this.dbDir, file)).read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
