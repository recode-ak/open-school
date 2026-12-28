import {
  type StreamAr,
  StreamPolisName,
  type StudentAr,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { StreamJsonRepo, StudentJsonRepo } from '../infra';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { AccruedStream } from './accrued-stream';
import { PastLeft } from './past-left';
import { PastNumbers } from './past-numbers';
import { PastStream } from './past-stream';
import type {
  PastNow,
  PastNumber,
  PastPlan,
  PastSource,
  PastStreamAbout,
  PastStreamsInput,
} from './polis-past.types';

/**
 * Прошлые потоки школы для разового переноса в polis (D-OS-27, уборка —
 * D-DEBT-64): какие они, их номера и план каждого. Записи школы только читает.
 */
export class PastStreams {
  private constructor(
    private readonly input: PastStreamsInput,
    private readonly streams: readonly StreamAr[],
    private readonly students: readonly StudentAr[],
    private readonly leftAt: ReadonlyMap<string, Timestamp>,
    private readonly fromTitles: PastNumbers,
  ) {}

  static async read(input: PastStreamsInput): Promise<PastStreams> {
    const { streamFile, studentFile, schoolId, lastBefore, leftFile } = input;
    const streams = await new StreamJsonRepo(streamFile).findAll({ schoolId });
    const students = await new StudentJsonRepo(studentFile).findByStreams(
      streams.map(({ uuid }) => uuid),
    );
    const leftAt = await new PastLeft(leftFile).read(students);
    const numbers = new PastNumbers(streams, lastBefore);
    return new PastStreams(input, streams, students, leftAt, numbers);
  }

  /** Номера всех потоков школы. */
  numbers(): readonly PastNumber[] {
    return this.streams.map((it) => this.number(it));
  }

  /** Почему номер из названия не взять. */
  numberProblems(): readonly string[] {
    return this.fromTitles.problems;
  }

  /** Потоки школы по номерам. */
  list(): readonly PastStreamAbout[] {
    return this.streams
      .map((stream) => ({
        ...this.number(stream),
        moduleId: stream.moduleId(),
        leaderId: stream.mentorId(),
        ids: this.ids(stream),
      }))
      .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  }

  /** Имя в polis; без номера его не собрать. */
  name(streamId: string, prefix: string, moduleTitle: string): string {
    const { number, title } = this.number(this.found(streamId));
    if (number === undefined) throw new Error(`номера нет: «${title}»`);
    return new StreamPolisName(prefix, moduleTitle, number).text();
  }

  /**
   * `now` нет — polis потока не знает. Сначала прошлое, а когда его не осталось —
   * накопленное: дни прошлого `AccruedStream` принял бы за настоящие.
   */
  plan(streamId: string, name: string, now: PastNow | undefined): PastPlan {
    const source = this.source(this.found(streamId), name);
    const plan = new PastStream(source, now).plan();
    const accrued = new AccruedStream(source, now);
    const isLeft = plan.steps.length > 0 || plan.problems.length > 0;
    if (accrued.hasPast() && isLeft) return plan;
    const { steps, gaps } = accrued.diff();
    const problems = gaps.map((it) => `${it.userId ?? 'поток'}: ${it.kind}`);
    return { ...plan, steps, problems, isAccrued: true };
  }

  private number(stream: StreamAr): PastNumber {
    const recorded = stream.number();
    const number = recorded ?? this.fromTitles.proposed(stream);
    return {
      streamId: stream.uuid,
      title: stream.view().title,
      isRecorded: recorded !== undefined,
      ...(number !== undefined && { number }),
    };
  }

  private source(stream: StreamAr, name: string): PastSource {
    const { moverId, at } = this.input;
    return {
      stream,
      students: this.students.filter((it) => it.belongsToStream(stream.uuid)),
      ids: this.ids(stream),
      name,
      moverId,
      leftAt: this.leftAt,
      at,
    };
  }

  private ids({ uuid }: StreamAr): DerivedPolisIds {
    return new DerivedPolisIds(this.input.schoolPolisId, uuid);
  }

  private found(streamId: string): StreamAr {
    const stream = this.streams.find(({ uuid }) => uuid === streamId);
    if (stream === undefined) throw new Error(`потока нет: ${streamId}`);
    return stream;
  }
}
