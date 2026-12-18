import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type {
  CompletionBlockers,
  PendingRequest,
  StreamMemberFact,
  StreamStudentFact,
} from './stream/stream.types';
import type { StudentAr } from './student/student.ar';
import { MEMBER_STATUSES } from './student/student.state';
import type { LagInfo, RosterEntry } from './student/student.types';

const HOUR_MS = 60 * 60 * 1000;
const DAY_HOURS = 24;
/** Часов без активности, после которых студент критически отстаёт (7 суток). */
const CRITICAL_AFTER_HOURS = 7 * DAY_HOURS;
/** Часов без активности, после которых студент отстаёт (4 суток). */
const LAGGING_AFTER_HOURS = 4 * DAY_HOURS;
/** Во сколько раз студент должен отставать от медианы, чтобы считаться отстающим. */
const MEDIAN_LAG_FACTOR = 1.3;

/** Медиана; пустой набор — 0. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/** Уровень и причина: по часам — `idle` (без занятий), по медиане — `pace`. */
function lagOf(
  hours: number,
  studyingMedian: number,
): Pick<LagInfo, 'lagLevel' | 'lagReason'> {
  if (hours > CRITICAL_AFTER_HOURS) return { lagLevel: 'critical' };
  if (hours > LAGGING_AFTER_HOURS) {
    return { lagLevel: 'lagging', lagReason: 'idle' };
  }
  if (studyingMedian > 0 && hours >= studyingMedian * MEDIAN_LAG_FACTOR) {
    return { lagLevel: 'lagging', lagReason: 'pace' };
  }
  return { lagLevel: 'on_track' };
}

/**
 * DQS: состав потока и заявки в него в проекциях по студентам. Только читает.
 */
export class StreamMembersDqs<R extends ReadonlyAr<StudentAr>> {
  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly students: readonly R[],
  ) {}

  /**
   * Ждущие решения ментора заявки в поток и просьбы ушедших вернуться
   * (`isReturn`): давние первыми по моменту подачи (`enrolledAt` заявки, дата
   * просьбы), при равенстве — по `uuid`: порядок не зависит от входа.
   */
  requests(): PendingRequest<R>[] {
    return this.students
      .filter(
        (student) =>
          student.belongsToStream(this.stream.uuid) &&
          StreamMembersDqs.awaitsDecision(student),
      )
      .map((student) => {
        const { enrolledAt, returnRequest } = student.view();
        const pendingAt = returnRequest?.pendingAt;
        return pendingAt === undefined
          ? { student, requestedAt: enrolledAt, isReturn: false }
          : { student, requestedAt: pendingAt, isReturn: true };
      })
      .sort(
        (a, b) =>
          a.requestedAt - b.requestedAt ||
          StreamMembersDqs.byUuid(a.student, b.student),
      );
  }

  /**
   * Кто мешает завершить поток: то же «не settled» (`StudentAr.isTerminal`),
   * что у правила `studentsSettled` в `facts`, — ждущие заявки и просьбы
   * ушедших вернуться числом, остальные (учатся, зачислены, на паузе) —
   * `userId`, давние первыми, как `requests`.
   */
  blockers(): CompletionBlockers {
    const pending = this.students
      .filter((student) => !student.isTerminal())
      .sort(StreamMembersDqs.byEnrollment);
    const { awaitsDecision } = StreamMembersDqs;
    return {
      withoutOutcome: pending
        .filter((student) => !awaitsDecision(student))
        .map((student) => student.view().userId),
      requests: pending.filter(awaitsDecision).length,
    };
  }

  /** Запись ждёт решения ментора: заявка в поток или просьба вернуться. */
  private static awaitsDecision(student: ReadonlyAr<StudentAr>): boolean {
    return student.isRequested() || student.hasPendingReturn();
  }

  /**
   * Поток можно завершить (SC-5): идёт, в нём была хоть одна запись студента
   * (не заявка и не отклонённая заявка) и никто не мешает (`blockers`).
   */
  completable(): boolean {
    const { withoutOutcome, requests } = this.blockers();
    return (
      this.stream.canComplete() &&
      this.memberFacts().length > 0 &&
      withoutOutcome.length === 0 &&
      requests === 0
    );
  }

  /**
   * Факты обо всех записях потока, включая заявки, — для правила
   * `studentsSettled`: поток спрашивает у студентов только итог, статус сырой.
   */
  facts(): StreamStudentFact[] {
    return this.students.map((student) => {
      const { userId, status } = student.view();
      return {
        studentId: student.uuid,
        userId,
        status,
        settled: student.isTerminal(),
        inProgress: student.isInProgress(),
        neverStarted: student.neverStarted(),
      };
    });
  }

  /** Давние первыми (`enrolledAt` — момент входа), при равенстве — по `uuid`. */
  private static byEnrollment(
    a: ReadonlyAr<StudentAr>,
    b: ReadonlyAr<StudentAr>,
  ): number {
    const first = a.view();
    const second = b.view();
    if (first.enrolledAt !== second.enrolledAt) {
      return first.enrolledAt - second.enrolledAt;
    }
    return StreamMembersDqs.byUuid(a, b);
  }

  /** Порядок по `uuid` — при равном моменте. */
  private static byUuid(
    a: ReadonlyAr<StudentAr>,
    b: ReadonlyAr<StudentAr>,
  ): number {
    if (a.uuid === b.uuid) return 0;
    return a.uuid < b.uuid ? -1 : 1;
  }

  /** Факты об участниках потока — состав без заявок и отклонённых заявок. */
  memberFacts(): StreamMemberFact[] {
    return this.facts().flatMap((fact) => {
      const status = MEMBER_STATUSES.find((it) => it === fact.status);
      return status === undefined ? [] : [{ ...fact, status }];
    });
  }

  /**
   * Отставание участников на момент `at`: время без занятий без пауз
   * (`StudentAr.idleMs`; 0 — нет ни активности, ни `activeSince`), полные дни
   * без занятий (`StudentAr.inactiveDays` — одно правило с экраном паузы и
   * обходом; фронт дни из часов не считает) и уровень.
   * Критично — больше 7 суток, отстаёт — больше 4; иначе — на 30%+ от
   * медианы учащихся; учащиеся на паузе в медиану не входят (их часы
   * стоят). Ушедшие и завершившие — `on_track`. `hasActivity` — только по
   * шагам и занятиям; `afterPause` — в нынешнем простое была пауза.
   */
  roster(at: Timestamp): RosterEntry[] {
    const members = this.students.filter(
      (student) =>
        student.belongsToStream(this.stream.uuid) && student.isMember(),
    );
    const hours = members.map((student) => (student.idleMs(at) ?? 0) / HOUR_MS);
    const studying = median(
      hours.filter((_, index) => {
        const member = members[index];
        return member?.isInProgress() && member.pauseAt(at) === undefined;
      }),
    );
    return members.map((student, index) => {
      const sinceLast = hours[index] ?? 0;
      return {
        studentId: student.uuid,
        ...(student.isInProgress()
          ? lagOf(sinceLast, studying)
          : { lagLevel: 'on_track' as const }),
        hoursSinceLastActivity: sinceLast,
        inactiveDays: student.inactiveDays(at),
        hasActivity: student.lastActivityAt() !== undefined,
        ...(student.pauseInIdle(at) === undefined
          ? {}
          : { afterPause: true as const }),
      };
    });
  }
}
