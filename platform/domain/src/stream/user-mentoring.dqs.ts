import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { SchoolDay } from './school-day';
import type { StreamAr, StreamView } from './stream/stream.ar';
import { StreamProgressDqs } from './stream-progress.dqs';
import type { StreamProgressSummary } from './stream-progress.types';
import { StreamProgressSummaries } from './stream-progress-summary';
import type { StudentAr } from './student/student.ar';
import type { UserMentoring, UserMentoringRow } from './user-mentoring.types';

type Student = ReadonlyAr<StudentAr>;
type Stream = ReadonlyAr<StreamAr>;

/**
 * DQS сводки «Менторство» человека (DOM-07): потоки, которые он ведёт, с
 * разбивкой студентов (счёт — `StreamProgressDqs`) и итоги по всем потокам.
 * Идентичности студентов наружу не отдаются. Только читает.
 */
export class UserMentoringDqs {
  /**
   * `streams` — потоки ментора; `students` — записи этих потоков (статус
   * любой, записи чужих потоков не считаются); `day` — день школы для
   * `StreamProgressDqs`; `polisOf` — полис потока, его выводит сервер.
   */
  constructor(
    private readonly streams: readonly Stream[],
    private readonly students: readonly Student[],
    private readonly day: SchoolDay,
    private readonly polisOf: (streamId: string) => string,
  ) {}

  /**
   * Строки потоков свежими по старту сверху; итоги — если есть хоть один поток.
   * `breakdown` строки — `StreamProgressDqs` на момент `at`, итоговый — их сумма.
   */
  build(at: Timestamp): UserMentoring {
    if (this.streams.length === 0) return { streams: [] };
    const breakdowns: StreamProgressSummary[] = [];
    const rows = this.ordered().map((stream) => {
      const view = stream.view();
      const breakdown = this.breakdown(stream, at);
      breakdowns.push(breakdown);
      return this.row(view, breakdown);
    });
    return {
      streams: rows,
      summary: { breakdown: StreamProgressSummaries.sum(breakdowns) },
    };
  }

  private row(
    { uuid, title, status, startDate, completedAt }: StreamView,
    breakdown: StreamProgressSummary,
  ): UserMentoringRow {
    return {
      streamId: uuid,
      polisId: this.polisOf(uuid),
      title,
      status,
      startDate,
      ...(completedAt === undefined ? {} : { completedAt }),
      breakdown,
    };
  }

  /** Сводка исходов потока — та же, что в шапке «Студентов» (`getStreamProgress`). */
  private breakdown(stream: Stream, at: Timestamp): StreamProgressSummary {
    const records = this.students.filter((r) => r.belongsToStream(stream.uuid));
    return new StreamProgressDqs(stream, records, this.day).build(at).summary;
  }

  /** Потоки по `startDate` убыванию, при равенстве — по `uuid` (не зависит от входа). */
  private ordered(): Stream[] {
    return this.streams
      .map((stream) => ({ stream, view: stream.view() }))
      .sort((a, b) => {
        if (a.view.startDate !== b.view.startDate) {
          return b.view.startDate - a.view.startDate;
        }
        if (a.view.uuid === b.view.uuid) return 0;
        return a.view.uuid < b.view.uuid ? -1 : 1;
      })
      .map(({ stream }) => stream);
  }
}
