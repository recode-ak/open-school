import {
  StudentReportAr,
  StudentReportArDef,
  type StudentReportState,
} from '@o-scl/domain/stream';
import { JsonFile, type StoredRecord, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { StudentReportRepo } from '../student-report/student-report.repo';

const Rows = v.array(StudentReportArDef.state);

/**
 * Отметки о записях дней студентов в JSON-файле: массив снимков, одна на
 * запись студента, цель и день. Только хранение — запись разбирает
 * `StudentReportArDef.state`. Битая запись — исключение, файл не
 * перезаписывается. Запись — через `JsonFile` (D-118).
 */
export class StudentReportJsonRepo
  extends VersionedRepository<StudentReportAr>
  implements StudentReportRepo
{
  readonly aggregate = StudentReportArDef;

  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<StudentReportAr | undefined> {
    const row = (await this.rows()).find((r) => r.uuid === uuid);
    return row && StudentReportAr.restore(row);
  }

  async findByDay(day: string): Promise<StudentReportAr[]> {
    const rows = await this.rows();
    return rows
      .filter((row) => row.day === day)
      .map((row) => StudentReportAr.restore(row));
  }

  async findAwaitingPolis(): Promise<StudentReportAr[]> {
    const rows = await this.rows();
    return rows
      .map((row) => StudentReportAr.restore(row))
      .filter((it) => it.isAwaitingPolis());
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: StudentReportAr): Promise<void> {
    const rows = await this.rows();
    const snapshot = ar.snapshot();
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (at === -1) rows.push(snapshot);
    else rows[at] = snapshot;
    await this.file.write(rows);
  }

  private async rows(): Promise<StudentReportState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
