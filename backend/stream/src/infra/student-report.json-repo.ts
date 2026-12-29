import {
  StudentReportAr,
  StudentReportArDef,
  type StudentReportState,
} from '@o-scl/domain/stream';
import { JsonFile, type StoredRecord, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { StudentReportRepo } from '../student-report/student-report.repo';
import type { StudentReportFiles } from './student-report.json-repo.types';

const Rows = v.array(StudentReportArDef.state);

/**
 * Отметки о записях дней и недель студентов в двух JSON-файлах, в каждом — массив
 * снимков. Дни в целях учебных проектов — отдельно: их файл читает и `v0.40.0`,
 * а запись другого рода уронила бы ей чтение всех (D-DEBT-80). Только хранение —
 * запись разбирает `StudentReportArDef.state`. Битая запись — исключение, файл
 * не перезаписывается. Запись — через `JsonFile` (D-118).
 */
export class StudentReportJsonRepo
  extends VersionedRepository<StudentReportAr>
  implements StudentReportRepo
{
  readonly aggregate = StudentReportArDef;

  private readonly projectDays: JsonFile;
  private readonly studentGoals: JsonFile;

  constructor(files: StudentReportFiles) {
    super();
    this.projectDays = new JsonFile(files.projectDays);
    this.studentGoals = new JsonFile(files.studentGoals);
  }

  async findById(uuid: string): Promise<StudentReportAr | undefined> {
    const row = await this.row(uuid);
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

  protected stored(uuid: string): Promise<StoredRecord | undefined> {
    return this.row(uuid);
  }

  protected async write(ar: StudentReportAr): Promise<void> {
    const file =
      ar.kind() === 'projectDay' ? this.projectDays : this.studentGoals;
    const rows = await this.read(file);
    const snapshot = ar.snapshot();
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (at === -1) rows.push(snapshot);
    else rows[at] = snapshot;
    await file.write(rows);
  }

  private async row(uuid: string): Promise<StudentReportState | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  private async rows(): Promise<StudentReportState[]> {
    return [
      ...(await this.read(this.projectDays)),
      ...(await this.read(this.studentGoals)),
    ];
  }

  private async read(file: JsonFile): Promise<StudentReportState[]> {
    const raw = await file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
