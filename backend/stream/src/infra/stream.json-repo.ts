import {
  StreamAr,
  StreamArDef,
  type StreamMark,
  StreamRecord,
  type StreamState,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import {
  JsonFile,
  Lock,
  type StoredRecord,
  VersionedRepository,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { StreamFilter, StreamRepo } from '../stream/stream.repo';

const Rows = v.array(StreamArDef.state);

/**
 * Потоки в JSON-файле: массив снапшотов. Только хранение — запись разбирает
 * `StreamArDef.state` (он же дописывает
 * `updatedAt`/`version`, D-36), агрегат восстанавливает `StreamAr.restore`.
 * Битая запись — исключение, файл не перезаписывается. Первая запись
 * переписывает весь файл в новом формате.
 * Запись — через `JsonFile` (D-118).
 */
export class StreamJsonRepo
  extends VersionedRepository<StreamAr>
  implements StreamRepo
{
  readonly aggregate = StreamArDef;

  private readonly file: JsonFile;
  /** Свой, не замок записи базы: внутри задачи репозиторий пишет. */
  private readonly turn = new Lock();

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<StreamAr | undefined> {
    return (await this.select((r) => r.uuid === uuid))[0];
  }

  async findByIds(ids: readonly string[]): Promise<StreamAr[]> {
    const wanted = new Set(ids);
    return this.select((r) => wanted.has(r.uuid));
  }

  async findAll(filter: StreamFilter = {}): Promise<StreamAr[]> {
    return this.select(
      (r) =>
        (!filter.status || r.status === filter.status) &&
        (!filter.mentorId || r.mentorId === filter.mentorId) &&
        (!filter.schoolId || r.schoolId === filter.schoolId),
    );
  }

  async findTopicsDue(at: Timestamp): Promise<StreamAr[]> {
    const all = await this.select(() => true);
    return all.filter((stream) => stream.isTopicDue(at));
  }

  async findTopicsToAnnounce(at: Timestamp): Promise<StreamAr[]> {
    const all = await this.select(() => true);
    return all.filter((stream) => stream.isTopicAnnounceDue(at));
  }

  async findBegun(): Promise<StreamAr[]> {
    const all = (await this.rows()).map(StreamAr.restore);
    return all.filter((stream) => stream.begun() !== undefined);
  }

  async marks(): Promise<StreamMark[]> {
    return (await this.rows()).map(StreamRecord.mark);
  }

  exclusive<T>(task: () => Promise<T>): Promise<T> {
    return this.turn.run(task);
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: StreamAr): Promise<void> {
    const rows = await this.rows();
    const snapshot = ar.snapshot();
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (at === -1) rows.push(snapshot);
    else rows[at] = snapshot;
    await this.file.write(rows);
  }

  private async select(
    predicate: (row: StreamState) => boolean,
  ): Promise<StreamAr[]> {
    const found = (await this.rows()).filter(predicate).map(StreamAr.restore);
    return found.filter((stream) => !stream.isUnconfirmed());
  }

  private async rows(): Promise<StreamState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
