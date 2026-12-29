import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import { StudentPlaceDqs } from './student-place.dqs';
import { StudentSpan } from './study-day/student-span';
import type {
  DaySpan,
  ProgramUnit,
  StudentWork,
} from './study-day/study-day.types';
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
 * учебный день (`StudyDayDqs`: свой шаг или 10 минут), место — `StudentPlaceDqs`.
 * Начавший учиться после конца недели в ней не участвует. Только читает.
 *
 * @see ./study-week.dqs.test.ts
 */
export class StudyWeekDqs {
  private readonly days: StudyDayDqs;
  private readonly projects: readonly ProgramUnit[];

  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    private readonly students: readonly Student[],
  ) {
    this.days = new StudyDayDqs(stream, students);
    this.projects = stream
      .view()
      .contentSnapshot.map(({ projectTitle: title, lessons }) => ({
        title,
        stepIds: lessons.flatMap((lesson) => lesson.stepIds),
      }));
  }

  /** Ждёт ли polis конец урока хоть одного студента: счёт недели неполон. */
  awaitsStep(week: StudyWeek): boolean {
    return this.days.awaitsStep(week.span);
  }

  summary(week: StudyWeek): StreamWeekSummary {
    const studied = this.studied(week);
    const present = new Set(studied.map(({ student }) => student.uuid));
    const silent = this.students.filter(
      (it) => !present.has(it.uuid) && this.isExpected(it, week),
    );
    const paused = silent.filter((it) => StudyWeekDqs.endsPaused(it, week));
    const absent = silent.filter((it) => !paused.includes(it));
    const median = StudyWeekDqs.median(studied.map(({ row }) => row.steps));
    const weak = studied.filter((it) => this.isWeak(it, week, median));
    const others = studied.filter((it) => !weak.includes(it));
    const { title, contentSnapshot } = this.stream.view();
    return {
      streamTitle: title,
      mentorId: this.stream.mentorId(),
      projects: contentSnapshot.length,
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
    const byId = new Map(this.students.map((it) => [it.uuid, it]));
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
      ...this.place(student, week),
    };
  }

  private toStudent(
    { student, row, finishedLessons }: Studied,
    { span }: StudyWeek,
  ): StudentWeekSummary {
    const { finished } = new StudentSpan(student, span).touched(this.projects);
    return {
      ...row,
      finishedLessons,
      finishedProjects: finished.map((it) => ({
        number: this.projects.indexOf(it) + 1,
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

  /** Ждали ли от студента учёбы: программа пройдена — ход за ментором. */
  private isExpected(student: Student, week: StudyWeek): boolean {
    return (
      student.isInProgress() &&
      !student.isUnconfirmed() &&
      StudyWeekDqs.since(student) < week.span.to &&
      !this.isProgramDone(student, week)
    );
  }

  /** Неполную неделю — пришёл в середине, пауза, конец программы — не судим. */
  private isWeak(
    { student, row }: Studied,
    { span }: StudyWeek,
    median: number,
  ): boolean {
    const isFull =
      StudyWeekDqs.since(student) <= span.from &&
      !student.isPausedWithin(span.from, span.to) &&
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
        ...this.place(student, week),
        ...(at !== undefined && { lastStepDay: week.dayOf(at) }),
      }));
  }

  private isProgramDone(student: Student, week: StudyWeek): boolean {
    return this.place(student, week).place?.status === 'programDone';
  }

  private place(
    student: Student,
    { span }: StudyWeek,
  ): Pick<WeekStudiedRow, 'place'> {
    const { contentSnapshot } = this.stream.view();
    const place = new StudentPlaceDqs(contentSnapshot, student).at(span.to);
    return place === undefined ? {} : { place };
  }

  /** На паузе ли в последний миг недели: пауза «по воскресенье» — ещё да. */
  private static endsPaused(student: Student, { span }: StudyWeek): boolean {
    return student.isPausedWithin(span.to - 1, span.to);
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
