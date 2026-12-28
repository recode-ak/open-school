import {
  StudentAr,
  StudentArDef,
  type StudentMark,
  StudentRecord,
  StudentRecordState,
} from '@o-scl/domain/stream';
import {
  type AppContext,
  JsonFile,
  type StoredRecord,
  VersionedRepository,
} from 'dmg-core/app';
import * as v from 'valibot';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import type { StreamPolisReader } from '../polis/stream-polis-reader';
import type { StudentRepo } from '../student/student.repo';

const Rows = v.array(StudentRecordState);
const SOURCE = 'studentRecords';

/** Откуда берётся вторая половина записи. */
type Polis = {
  readonly reader: Pick<StreamPolisReader, 'participants' | 'participations'>;
  readonly schoolPolisId: string;
  readonly logger: AppContext['logger'];
};

/** Вторые половины записей этих потоков. */
type AskPolis = (
  streamIds: readonly string[],
) => ReturnType<StreamPolisReader['participants']>;

/** Чем спросить polis, если не потоками, и отбор по обеим половинам. */
type Assembly = {
  readonly ask?: AskPolis;
  readonly isWanted?: (record: StudentRecord) => boolean;
};

/**
 * Студенты из двух половин: школьная — в JSON-файле, участие и исход — в
 * polis. Агрегат собирает `StudentRecord`; в файл уходит только школьная
 * половина. Отбор по школьным полям — до обращения к polis: записи одного
 * человека — одно обращение, остальное — по одному на поток; polis не ответил —
 * `ServiceUnavailable`.
 * Файл читается раньше polis: период в нём появляется не позже, чем в файле.
 */
export class StudentRecordJsonRepo
  extends VersionedRepository<StudentAr>
  implements StudentRepo
{
  readonly aggregate = StudentArDef;

  private readonly file: JsonFile;
  /** О чём журнал уже знает: запись читают на каждом экране. */
  private readonly said = new Set<string>();

  constructor(
    filePath: string,
    private readonly polis: Polis,
  ) {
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
    return this.select((r) => r.userId === userId, {
      ask: (ids) => this.polis.reader.participations(userId, ids),
    });
  }

  async findStudying(): Promise<StudentAr[]> {
    const found = await this.select(
      (r) =>
        r.request === undefined &&
        r.completedAt === undefined &&
        r.stays.at(-1)?.goneAt === undefined,
    );
    return found.filter((student) => student.isInProgress());
  }

  async findWithOpenSession(): Promise<StudentAr[]> {
    const found = await this.select(
      ({ studySessions = [] }) =>
        studySessions.at(-1)?.endedAt === undefined && studySessions.length > 0,
    );
    return found.filter((student) => student.hasOpenSession());
  }

  async findRequested(): Promise<StudentAr[]> {
    const found = await this.select((r) => r.request === 'requested');
    return found.filter((student) => student.isRequested());
  }

  async findReturnRequested(): Promise<StudentAr[]> {
    const found = await this.select((r) => r.returnRequest !== undefined);
    return found.filter((student) => student.hasPendingReturn());
  }

  async findGraduates(): Promise<StudentAr[]> {
    const found = await this.select((r) => r.request === undefined);
    return found.filter((student) => student.isGraduate());
  }

  async findEndedSince(since: number): Promise<StudentAr[]> {
    const found = await this.select(
      (r) => StudentRecord.mayHaveEndedSince(r, since),
      { isWanted: (record) => record.isEndDaySince(since) },
    );
    return found.filter((student) => student.hasEndedSince(since));
  }

  async findBegun(streamId: string): Promise<StudentAr[]> {
    const rows = await this.rows();
    return this.assembled(
      rows.filter((r) => r.streamId === streamId && r.begun !== undefined),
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
    const at = rows.findIndex((r) => r.uuid === ar.uuid);
    if (ar.isVoid()) {
      if (at !== -1) rows.splice(at, 1);
    } else {
      const state = ar.snapshot();
      const half = StudentRecord.half(state, this.idsOf(state.streamId));
      if (at === -1) rows.push(half);
      else rows[at] = half;
    }
    await this.file.write(rows);
  }

  /** Записи по школьным полям; неподтверждённые — в `findBegun` и `marks`. */
  private async select(
    predicate: (row: StudentRecordState) => boolean,
    assembly?: Assembly,
  ): Promise<StudentAr[]> {
    const rows = (await this.rows()).filter(
      (row) => row.begun?.action !== 'enroll' && predicate(row),
    );
    return this.assembled(rows, assembly);
  }

  private async assembled(
    rows: readonly StudentRecordState[],
    {
      ask = (ids) => this.polis.reader.participants(ids),
      isWanted = () => true,
    }: Assembly = {},
  ): Promise<StudentAr[]> {
    // Заявка без участия — вся в школе
    const inPolis = rows.filter((r) => !r.request || r.stays.length > 0);
    const people = await ask(inPolis.map((r) => r.streamId));
    return rows.flatMap((row) => {
      const known = people.get(row.streamId);
      const person = known?.find((it) => it.person.personId === row.userId);
      const record = new StudentRecord(row, person);
      return isWanted(record) ? (this.read(row, record) ?? []) : [];
    });
  }

  private read(
    row: StudentRecordState,
    record: StudentRecord,
  ): StudentAr | undefined {
    const { state, problem } = record.read();
    if (problem !== undefined) this.report(row, problem);
    return state && StudentAr.restore(state);
  }

  private report(
    { uuid: studentId, streamId }: StudentRecordState,
    problem: 'no_period' | 'foreign_outcome',
  ): void {
    const key = `${studentId}:${problem}`;
    if (this.said.has(key)) return;
    this.said.add(key);
    const meta = { studentId, streamId, problem };
    if (problem === 'no_period') {
      this.polis.logger.error(
        SOURCE,
        'Запись студента не прочитать: её периода участия нет в polis',
        meta,
      );
    } else {
      this.polis.logger.warn(
        SOURCE,
        'Итог студента в polis поставлен не школой: исходом не считается',
        meta,
      );
    }
  }

  private idsOf(streamId: string): DerivedPolisIds {
    return new DerivedPolisIds(this.polis.schoolPolisId, streamId);
  }

  protected async rows(): Promise<StudentRecordState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
