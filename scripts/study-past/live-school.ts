import { join, resolve } from 'node:path';
import { STREAM_RECORDS_FILE, STUDENT_RECORDS_FILE } from '@o-scl/assembly';
import {
  DerivedPolisIds,
  StreamPolisReader,
  StreamRecordJsonRepo,
  StudentRecordJsonRepo,
  StudyPast,
  type StudyPastLinks,
  StudyPastRecords,
  type StudyPastSource,
} from '@o-scl/be-stream';
import { PolisModuleDef } from '@o-scl/domain/polis/contract';
import {
  StreamModuleDef,
  SyncStudyLessonsJobDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import type { ScriptApp } from '../_app';
import { warnOnlyLogger } from '../_course-client';
import type { StudySchool } from './study-past.types';

const NAME = 'study-past';

type SchoolRead = Omit<StudyPastSource, 'taken' | 'today'>;

/** Записи школы в каталоге: читает и пишет их теми же классами, что бот. */
export class LiveSchool implements StudySchool {
  private readonly reader: StreamPolisReader;
  private readonly streams: StreamRecordJsonRepo;
  private readonly students: StudentRecordJsonRepo;
  private readonly records: StudyPastRecords;
  private read: SchoolRead | undefined;

  constructor(
    private readonly app: ScriptApp,
    dbDir: string,
    private readonly schoolPolisId: string,
    now: () => number,
  ) {
    const facades = app.facadesOf(PolisModuleDef);
    this.reader = new StreamPolisReader(facades, schoolPolisId);
    const polis = { reader: this.reader, logger: warnOnlyLogger };
    const dir = resolve(dbDir);
    this.streams = new StreamRecordJsonRepo(
      join(dir, STREAM_RECORDS_FILE),
      polis,
    );
    this.students = new StudentRecordJsonRepo(join(dir, STUDENT_RECORDS_FILE), {
      ...polis,
      schoolPolisId,
    });
    this.records = new StudyPastRecords(this.students, now);
  }

  async plan(today: string, taken: StudyPastSource['taken']) {
    this.read ??= await this.source();
    const { students } = this.read;
    const plan = new StudyPast({ ...this.read, taken, today }).plan();
    // Непрочитанную запись репозиторий пропускает молча: перенос её потерял бы
    const known = new Set(students.map(({ uuid }) => uuid));
    const lost = (await this.versions())
      .filter(({ studentId }) => !known.has(studentId))
      .map(({ studentId }) => `${studentId}: запись не прочитана`);
    return { ...plan, problems: [...lost, ...plan.problems] };
  }

  private async source(): Promise<SchoolRead> {
    const streams = await this.streams.findAll({});
    const streamIds = streams.map(({ uuid }) => uuid);
    const students = await this.students.findByStreams(streamIds);
    const participants = await this.reader.participants(streamIds);
    const names = await this.names(students.map((it) => it.view().userId));
    const { schoolPolisId } = this;
    return { schoolPolisId, streams, students, participants, names };
  }

  async polisIds() {
    const streams = await this.streams.findAll({});
    return streams.map(
      ({ uuid }) => new DerivedPolisIds(this.schoolPolisId, uuid).polisId,
    );
  }

  versions() {
    return this.records.versions();
  }

  link(item: StudyPastLinks) {
    return this.records.link(item);
  }

  hasLinks(item: StudyPastLinks) {
    return this.records.hasLinks(item);
  }

  async syncLessons() {
    const res = await this.app.runJob(StreamModuleDef, SyncStudyLessonsJobDef);
    if (!res.ok) throw new Error(`сверка уроков: ${res.error.code}`);
    return { changed: res.value.processed, failed: res.value.failed };
  }

  private async names(
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const res = await this.app.runAsApp(
      NAME,
      UserModuleDef,
      GetUsersByIdsUcDef,
      {
        userIds: [...new Set(userIds)],
      },
    );
    if (!res.ok || res.value.unavailable.length > 0) {
      throw new Error('люди не прочитаны: сервис людей молчит');
    }
    return new Map(res.value.users.map(({ uuid, name }) => [uuid, name]));
  }
}
