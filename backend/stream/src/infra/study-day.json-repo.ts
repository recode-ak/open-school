import {
  StudyDayAr,
  StudyDayArDef,
  type StudyDayState,
} from '@o-scl/domain/stream';
import { JsonFile, type StoredRecord, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { StudyDayRepo } from '../study-day/study-day.repo';

const Rows = v.array(StudyDayArDef.state);

/**
 * Учебные дни потоков в JSON-файле: массив снимков, одна запись на поток и
 * день. Только хранение — запись разбирает `StudyDayArDef.state`, агрегат
 * восстанавливает `StudyDayAr.restore`. Битая запись — исключение, файл не
 * перезаписывается. Запись — через `JsonFile` (D-118).
 */
export class StudyDayJsonRepo
  extends VersionedRepository<StudyDayAr>
  implements StudyDayRepo
{
  readonly aggregate = StudyDayArDef;

  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<StudyDayAr | undefined> {
    const row = (await this.rows()).find((r) => r.uuid === uuid);
    return row && StudyDayAr.restore(row);
  }

  async findAwaitingPolis(): Promise<StudyDayAr[]> {
    const rows = await this.rows();
    return rows
      .map((row) => StudyDayAr.restore(row))
      .filter((day) => day.isAwaitingPolis());
  }

  async findWeeksAwaitingPolis(): Promise<StudyDayAr[]> {
    const rows = await this.rows();
    return rows
      .map((row) => StudyDayAr.restore(row))
      .filter((day) => day.isWeekAwaitingPolis());
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: StudyDayAr): Promise<void> {
    const rows = await this.rows();
    const snapshot = ar.snapshot();
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (at === -1) rows.push(snapshot);
    else rows[at] = snapshot;
    await this.file.write(rows);
  }

  private async rows(): Promise<StudyDayState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
