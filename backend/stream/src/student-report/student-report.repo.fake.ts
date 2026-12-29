import {
  StudentReportAr,
  StudentReportArDef,
  type StudentReportState,
} from '@o-scl/domain/stream';
import { MemoryRepo } from 'dmg-core/testing';
import type { StudentReportRepo } from './student-report.repo';

/** Фейк порта `StudentReportRepo` для тестов: записи — память базы. */
export class StudentReportRepoFake
  extends MemoryRepo<StudentReportAr, StudentReportState>
  implements StudentReportRepo
{
  constructor() {
    super(StudentReportArDef, StudentReportAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);

  findByDay = async (day: string) => this.where((it) => it.day === day);

  findAwaitingPolis = async () =>
    this.where(() => true).filter((it) => it.isAwaitingPolis());
}
