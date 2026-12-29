import {
  StudyDayAr,
  StudyDayArDef,
  type StudyDayState,
} from '@o-scl/domain/stream';
import { MemoryRepo } from 'dmg-core/testing';
import type { StudyDayRepo } from './study-day.repo';

/** Фейк порта `StudyDayRepo` для тестов Job: дни — память базы. */
export class StudyDayRepoFake
  extends MemoryRepo<StudyDayAr, StudyDayState>
  implements StudyDayRepo
{
  constructor() {
    super(StudyDayArDef, StudyDayAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);

  findAwaitingPolis = async () =>
    this.where(() => true).filter((day) => day.isAwaitingPolis());

  findWeeksAwaitingPolis = async () =>
    this.where(() => true).filter((day) => day.isWeekAwaitingPolis());
}
