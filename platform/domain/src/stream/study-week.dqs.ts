import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import { StudentSpan } from './study-day/student-span';
import type { DaySpan, StudentWork } from './study-day/study-day.types';
import type { StudyWeek } from './study-day/study-week';
import {
  WEAK_STEPS_SHARE,
  WEAK_STUDY_DAYS,
} from './study-day/study-week.const';
import type {
  StreamWeekSummary,
  StudentWeekSummary,
  WeekAbsentRow,
  WeekPausedRow,
  WeekStudiedRow,
} from './study-day/study-week.types';
import { StudyDayDqs } from './study-day.dqs';

type Student = ReadonlyAr<StudentAr>;

/** Учившийся на неделе: строка ментору и что ещё сказать ему самому. */
type Studied = {
  readonly student: Student;
  readonly row: WeekStudiedRow;
  readonly finishedLessons: number;
};

/**
 * DQS: неделя потока — кто учился, кто слабо, кто нет. «Учился» — был хоть один
 * учебный день (свой шаг или 10 минут); это, место в программе и «есть ли что
 * учить» решает `StudyDayDqs` — как в итоге дня.
 * Начавший учиться после конца недели в ней не участвует. Только читает.
 *
 * @see ./study-week.dqs.test.ts
 */
export class StudyWeekDqs {
  private readonly days: StudyDayDqs;

  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    students: readonly Student[],
  ) {
    this.days = new StudyDayDqs(stream, students);
  }

  /** Ждёт ли polis конец урока хоть одного студента: счёт недели неполон. */
  awaitsStep(week: StudyWeek): boolean {
    return this.days.awaitsStep(week.span);
  }

  /**
   * Сводка недели в момент отправки `at`: счёт от него не зависит, а пауза —
   * да. Школа обещала, пока она идёт, о простое не писать.
   */
  summary(week: StudyWeek, at: Timestamp): StreamWeekSummary {
    const studied = this.studied(week);
    const present = new Set(studied.map(({ student }) => student.uuid));
    const silent = this.days.students.filter(
      (it) => !present.has(it.uuid) && this.isExpected(it, week),
    );
    const paused = silent.filter((it) =>
      StudyWeekDqs.isPaused(it, week.span.to - 1, week, at),
    );
    const absent = silent.filter((it) => !paused.includes(it));
    const median = StudyWeekDqs.median(studied.map(({ row }) => row.steps));
    const weak = studied.filter(
      (it) =>
        StudyWeekDqs.isWeak(it, week, median) &&
        !StudyWeekDqs.isPaused(it.student, week.span.from, week, at),
    );
    const others = studied.filter((it) => !weak.includes(it));
    const { projects } = this.days;
    return {
      streamTitle: this.stream.view().title,
      mentorId: this.stream.mentorId(),
      projects: projects.length,
      total: studied.length + absent.length,
      ...this.compared([...studied.map((it) => it.student), ...absent], week),
      students: studied.map((it) => this.toStudent(it, week)),
      absent: this.absentRows(absent, week),
      weak: weak.map(({ row }) => row),
      others: others.map(({ row }) => row),
      paused: paused.map(StudyWeekDqs.person),
    };
  }

  /** Учившиеся: больше шагов — выше, при равных — дольше. */
  private studied(week: StudyWeek): Studied[] {
    const days = this.studyDays(week.days);
    const byId = new Map(this.days.students.map((it) => [it.uuid, it]));
    return this.days.workIn(week.span).flatMap((done): Studied[] => {
      const student = byId.get(done.studentId);
      const count = days.get(done.studentId);
      // Минуты разных дней набрали порог вместе, а учебного дня не было
      if (student === undefined || count === undefined) return [];
      return [
        {
          student,
          row: this.studiedRow(student, week, done, count),
          finishedLessons: done.work.lessons.finished.length,
        },
      ];
    });
  }

  private studiedRow(
    student: Student,
    week: StudyWeek,
    { work: { steps, minutes } }: StudentWork,
    days: number,
  ): WeekStudiedRow {
    return {
      ...StudyWeekDqs.person(student),
      steps,
      minutes,
      days,
      ...(StudyWeekDqs.since(student) < week.span.from && {
        stepsBefore: new StudentSpan(student, week.before).steps.length,
      }),
      ...this.days.place(student, week.span),
    };
  }

  private toStudent(
    { student, row, finishedLessons }: Studied,
    { span }: StudyWeek,
  ): StudentWeekSummary {
    const { projects } = this.days;
    const { finished } = new StudentSpan(student, span).touched(projects);
    return {
      ...row,
      finishedLessons,
      finishedProjects: finished.map((it) => ({
        number: projects.indexOf(it) + 1,
        title: it.title,
      })),
    };
  }

  /** Сколько учебных дней у каждого; ни одного — записи нет. */
  private studyDays(days: readonly DaySpan[]): ReadonlyMap<string, number> {
    const counts = new Map<string, number>();
    for (const { studentId } of days.flatMap((day) => this.days.workIn(day))) {
      counts.set(studentId, (counts.get(studentId) ?? 0) + 1);
    }
    return counts;
  }

  /** «Неделей раньше» — по тем же людям; никого из них ещё не было — нет поля. */
  private compared(
    students: readonly Student[],
    { span, daysBefore }: StudyWeek,
  ): Pick<StreamWeekSummary, 'studiedBefore'> {
    const wasThere = students.some((it) => StudyWeekDqs.since(it) < span.from);
    if (!wasThere) return {};
    const before = this.studyDays(daysBefore);
    return {
      studiedBefore: students.filter((it) => before.has(it.uuid)).length,
    };
  }

  /** Ждали ли от студента учёбы на этой неделе; о паузе — `isPaused`. */
  private isExpected(student: Student, week: StudyWeek): boolean {
    return (
      StudyWeekDqs.since(student) < week.span.to &&
      this.days.hasWork(student, week.span)
    );
  }

  /** Неполную неделю — пришёл в середине, конец программы — не судим. */
  private static isWeak(
    { student, row }: Studied,
    { span }: StudyWeek,
    median: number,
  ): boolean {
    const isFull =
      StudyWeekDqs.since(student) <= span.from &&
      row.place?.status !== 'programDone';
    return (
      isFull &&
      (row.days <= WEAK_STUDY_DAYS || row.steps < median * WEAK_STEPS_SHARE)
    );
  }

  private absentRows(
    students: readonly Student[],
    week: StudyWeek,
  ): WeekAbsentRow[] {
    const past = { from: 0, to: week.span.from };
    return students
      .map((student) => ({
        student,
        at: new StudentSpan(student, past).steps.at(-1)?.completedAt,
      }))
      .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
      .map(({ student, at }) => ({
        ...StudyWeekDqs.person(student),
        ...this.days.place(student, week.span),
        ...(at !== undefined && { lastStepDay: week.dayOf(at) }),
      }));
  }

  /**
   * Была ли пауза с `from` до конца недели или идёт в `at`, когда сводка
   * уходит: взятая уже в понедельник утром — тоже пауза.
   */
  private static isPaused(
    student: Student,
    from: Timestamp,
    { span }: StudyWeek,
    at: Timestamp,
  ): boolean {
    return (
      student.isPausedWithin(from, span.to) || student.pauseAt(at) !== undefined
    );
  }

  /** С какого момента учится: запуск потока, вступление или возврат. */
  private static since(student: Student): number {
    const { activeSince, enrolledAt } = student.view();
    return activeSince ?? enrolledAt;
  }

  /** Медиана; пусто — 0. */
  private static median(values: readonly number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const upper = sorted[Math.floor(sorted.length / 2)] ?? 0;
    const lower = sorted[Math.ceil(sorted.length / 2) - 1] ?? 0;
    return (lower + upper) / 2;
  }

  private static person(student: Student): WeekPausedRow {
    return { studentId: student.uuid, userId: student.view().userId };
  }
}
