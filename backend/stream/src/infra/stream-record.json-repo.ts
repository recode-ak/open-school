import {
  StreamAr,
  StreamArDef,
  type StreamMark,
  type StreamPolis,
  StreamRecord,
  type StreamRecordRead,
  StreamRecordState,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import {
  type AppContext,
  JsonFile,
  Lock,
  type StoredRecord,
  VersionedRepository,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { StreamPolisReader } from '../polis/stream-polis-reader';
import type { StreamFilter, StreamRepo } from '../stream/stream.repo';

const Rows = v.array(StreamRecordState);
const SOURCE = 'streamRecords';

type Problem = NonNullable<StreamRecordRead['problem']>;

/** Откуда берётся вторая половина потока. */
type Polis = {
  readonly reader: Pick<StreamPolisReader, 'polises'>;
  readonly logger: AppContext['logger'];
};

/**
 * Потоки из двух половин: школьная — в JSON-файле, ментор и этап — в polis.
 * Агрегат собирает `StreamRecord`; в файл уходит только школьная половина.
 * Отбор по школьным полям — до обращения к polis, одно чтение — не больше
 * одного обращения; polis не ответил — `ServiceUnavailable`.
 *
 * @see ./stream-record.json-repo.test.ts
 */
export class StreamRecordJsonRepo
  extends VersionedRepository<StreamAr>
  implements StreamRepo
{
  readonly aggregate = StreamArDef;

  private readonly file: JsonFile;
  /** Свой, не замок записи базы: внутри задачи репозиторий пишет. */
  private readonly turn = new Lock();
  /** О чём журнал уже знает: поток читают на каждом экране. */
  private readonly said = new Set<string>();

  constructor(
    filePath: string,
    private readonly polis: Polis,
  ) {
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

  async findAll({
    status,
    mentorId,
    schoolId,
  }: StreamFilter = {}): Promise<StreamAr[]> {
    const found = await this.select(
      (r) =>
        (!schoolId || r.schoolId === schoolId) &&
        (!status || (status === 'archived') === (r.archived === true)),
    );
    return found.filter(
      (stream) =>
        (!status || stream.view().status === status) &&
        (!mentorId || stream.isMentoredBy(mentorId)),
    );
  }

  async findTopicsDue(at: Timestamp): Promise<StreamAr[]> {
    const found = await this.withTopicTerm();
    return found.filter((stream) => stream.isTopicDue(at));
  }

  async findTopicsToAnnounce(at: Timestamp): Promise<StreamAr[]> {
    const found = await this.withTopicTerm();
    return found.filter((stream) => stream.isTopicAnnounceDue(at));
  }

  async findBegun(): Promise<StreamAr[]> {
    const rows = await this.rows();
    return this.assembled(rows.filter((r) => r.begun !== undefined));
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
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (ar.isVoid()) {
      if (at !== -1) rows.splice(at, 1);
    } else {
      const half = StreamRecord.half(ar.snapshot());
      if (at === -1) rows.push(half);
      else rows[at] = half;
    }
    await this.file.write(rows);
  }

  /** Срок темы пишет школа: у кого его нет, о том polis не спрашиваем. */
  private withTopicTerm(): Promise<StreamAr[]> {
    return this.select((r) => r.topic?.removeAt !== undefined);
  }

  /** Потоки по школьным полям; неподтверждённые — в `findBegun` и `marks`. */
  private async select(
    predicate: (row: StreamRecordState) => boolean,
  ): Promise<StreamAr[]> {
    const rows = (await this.rows()).filter(
      (row) => row.begun?.action !== 'create' && predicate(row),
    );
    return this.assembled(rows);
  }

  private async assembled(
    rows: readonly StreamRecordState[],
  ): Promise<StreamAr[]> {
    // Новый поток до подтверждения — весь в школе
    const inPolis = rows.filter((r) => r.begun?.action !== 'create');
    const polises = await this.polis.reader.polises(inPolis.map((r) => r.uuid));
    const read = rows.map((row) => {
      const { uuid } = row;
      return { uuid, ...StreamRecordJsonRepo.read(row, polises) };
    });
    await this.report(read, polises);
    return read.flatMap(({ state }) =>
      state === undefined ? [] : [StreamAr.restore(state)],
    );
  }

  private static read(
    row: StreamRecordState,
    polises: ReadonlyMap<string, StreamPolis>,
  ): StreamRecordRead {
    return new StreamRecord(row, polises.get(row.uuid)).read();
  }

  /**
   * Говорит о расхождении половин по свежей школьной строке: пока отвечал
   * polis, школа могла сама начать или записать действие.
   */
  private async report(
    read: readonly { uuid: string; problem?: Problem | undefined }[],
    polises: ReadonlyMap<string, StreamPolis>,
  ): Promise<void> {
    const suspects = new Set(
      read.flatMap(({ uuid, problem }) =>
        problem === undefined || this.said.has(`${uuid}:${problem}`)
          ? []
          : [uuid],
      ),
    );
    if (suspects.size === 0) return;
    for (const row of await this.rows()) {
      if (!suspects.has(row.uuid)) continue;
      const { problem } = StreamRecordJsonRepo.read(row, polises);
      if (problem !== undefined) this.say(row.uuid, problem);
    }
  }

  private say(streamId: string, problem: Problem): void {
    const key = `${streamId}:${problem}`;
    if (this.said.has(key)) return;
    this.said.add(key);
    const meta = { streamId, problem };
    if (problem === 'no_polis') {
      this.polis.logger.error(
        SOURCE,
        'Поток не прочитать: его полиса нет в polis',
        meta,
      );
    } else {
      this.polis.logger.warn(
        SOURCE,
        'Поток закрыли в самом polis, а не в школе: считается завершённым',
        meta,
      );
    }
  }

  protected async rows(): Promise<StreamRecordState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
