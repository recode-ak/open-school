import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { SchoolDay } from './school-day';
import type { StreamAr } from './stream/stream.ar';
import { StreamMembersDqs } from './stream-members.dqs';
import type {
  Standing,
  StreamProgress,
  StreamProgressRow,
  StreamProgressSummary,
} from './stream-progress.types';
import type { StudentAr } from './student/student.ar';
import type { LagInfo } from './student/student.types';
import { StudentProgressDqs } from './student-progress.dqs';

type Student = ReadonlyAr<StudentAr>;

/**
 * Ранг положения в списке: меньше — выше; на паузе — после идущих в темпе
 * (внимания не просит), завершённые и ушедшие — один ранг.
 */
const RANK: Record<Standing, number> = {
  critical: 0,
  awaiting_outcome: 1,
  lagging: 2,
  on_track: 3,
  paused: 4,
  passed: 5,
  not_mastered: 5,
  unfinished: 5,
  left: 5,
};

/**
 * DQS: список студентов потока — строка на студента с положением
 * (`standing`), прогрессом по снимку и отставанием, и сводка по ним. На
 * паузе — последний день паузы днём школы `day`.
 * Отставание — `StreamMembersDqs.roster`, прогресс, темп и «ждёт итога» —
 * `StudentProgressDqs`, исход — вопросы `StudentAr`; здесь только сборка,
 * порядок и счёт. Только читает.
 * @see platform/domain/docs/stream.md §8
 */
export class StreamProgressDqs {
  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly students: readonly Student[],
    private readonly day: SchoolDay,
  ) {}

  /** Строки и сводка на момент `at`; строки считаются один раз. */
  build(at: Timestamp): StreamProgress {
    const students = this.rows(at);
    return { summary: this.summaryOf(students), students };
  }

  /**
   * Строки в порядке: `critical` → `awaiting_outcome` → `lagging` →
   * `on_track` → `paused` → завершённые и ушедшие; внутри — по убыванию процента,
   * ничья — порядок входа. Студенты чужих потоков не входят.
   */
  private rows(at: Timestamp): StreamProgressRow[] {
    const lags = new Map(
      new StreamMembersDqs(this.stream, this.students)
        .roster(at)
        .map(({ studentId, ...lag }) => [studentId, lag]),
    );
    const snapshot = this.stream.view().contentSnapshot;
    const rows = this.students.flatMap((student) => {
      const lag = lags.get(student.uuid);
      if (!lag) return [];
      return [
        this.rowOf(new StudentProgressDqs(snapshot, student), student, lag, at),
      ];
    });
    // `sort` стабилен: ничья оставляет порядок входа
    return rows.sort(
      (a, b) =>
        RANK[a.standing] - RANK[b.standing] ||
        b.progress.percent - a.progress.percent,
    );
  }

  /** Сводка по строкам: учащиеся включают ждущих итога и на паузе. */
  private summaryOf(rows: readonly StreamProgressRow[]): StreamProgressSummary {
    const count = (standing: Standing) =>
      rows.filter((row) => row.standing === standing).length;
    const awaitingOutcome = count('awaiting_outcome');
    const paused = count('paused');
    return {
      total: rows.length,
      studying:
        count('critical') +
        awaitingOutcome +
        count('lagging') +
        count('on_track') +
        paused,
      left: count('left'),
      passed: count('passed'),
      notMastered: count('not_mastered'),
      unfinished: count('unfinished'),
      awaitingOutcome,
      paused,
    };
  }

  private rowOf(
    progress: StudentProgressDqs,
    student: Student,
    lag: LagInfo,
    at: Timestamp,
  ): StreamProgressRow {
    const standing = progress.standing(at, lag);
    const pause = standing === 'paused' ? student.pauseAt(at) : undefined;
    return {
      studentId: student.uuid,
      userId: student.view().userId,
      standing,
      progress: progress.computeProgress(),
      lag,
      ...(pause === undefined
        ? {}
        : { pauseLastDay: this.day.lastDayBefore(pause.until) }),
    };
  }
}
