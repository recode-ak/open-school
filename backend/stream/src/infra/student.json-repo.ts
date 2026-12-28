import {
  StudentAr,
  StudentArDef,
  type StudentMark,
  StudentRecord,
  type StudentState,
} from '@o-scl/domain/stream';
import { JsonFile, type StoredRecord, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { StudentRepo } from '../student/student.repo';

const Rows = v.array(StudentArDef.state);

/**
 * Студенты в JSON-файле: массив снапшотов. Только хранение — запись разбирает
 * `StudentArDef.state` (он же дописывает
 * `updatedAt`/`version`, D-36), агрегат восстанавливает `StudentAr.restore`.
 * Битая запись — исключение, файл не перезаписывается. Первая запись
 * переписывает весь файл в новом формате.
 * Запись — через `JsonFile` (D-118).
 */
export class StudentJsonRepo
  extends VersionedRepository<StudentAr>
  implements StudentRepo
{
  readonly aggregate = StudentArDef;

  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<StudentAr | undefined> {
    return (await this.select((r) => r.uuid === uuid))[0];
  }

  async findByStream(streamId: string): Promise<StudentAr[]> {
    return this.select((r) => r.streamId === streamId);
  }

  async findByStreams(streamIds: readonly string[]): Promise<StudentAr[]> {
    const wanted = new Set(streamIds);
    return this.select((r) => wanted.has(r.streamId));
  }

  async findByUser(userId: string): Promise<StudentAr[]> {
    return this.select((r) => r.userId === userId);
  }

  async findStudying(): Promise<StudentAr[]> {
    const all = await this.select(() => true);
    return all.filter((student) => student.isInProgress());
  }

  async findWithOpenSession(): Promise<StudentAr[]> {
    const all = await this.select(() => true);
    return all.filter((student) => student.hasOpenSession());
  }

  async findRequested(): Promise<StudentAr[]> {
    const all = await this.select(() => true);
    return all.filter((student) => student.isRequested());
  }

  async findReturnRequested(): Promise<StudentAr[]> {
    const all = await this.select(() => true);
    return all.filter((student) => student.hasPendingReturn());
  }

  async findGraduates(): Promise<StudentAr[]> {
    const all = await this.select(() => true);
    return all.filter((student) => student.isGraduate());
  }

  async findEndedSince(since: number): Promise<StudentAr[]> {
    const all = await this.select(() => true);
    return all.filter((student) => student.hasEndedSince(since));
  }

  async findBegun(streamId: string): Promise<StudentAr[]> {
    const all = (await this.rows()).map(StudentAr.restore);
    return all.filter(
      (student) =>
        student.belongsToStream(streamId) && student.begun() !== undefined,
    );
  }

  async marks(): Promise<StudentMark[]> {
    return (await this.rows()).map(StudentRecord.mark);
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: StudentAr): Promise<void> {
    const rows = await this.rows();
    const snapshot = ar.snapshot();
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (at === -1) rows.push(snapshot);
    else rows[at] = snapshot;
    await this.file.write(rows);
  }

  private async select(
    predicate: (row: StudentState) => boolean,
  ): Promise<StudentAr[]> {
    const found = (await this.rows()).filter(predicate).map(StudentAr.restore);
    return found.filter((student) => !student.isUnconfirmed());
  }

  private async rows(): Promise<StudentState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
