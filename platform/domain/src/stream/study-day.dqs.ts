import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import type { StepRecord } from './student/student.state';
import { MINUTE_MS } from './student/student.types';
import { StudentSpan } from './study-day/student-span';
import {
  AVERAGE_MIN_STUDY_DAYS,
  STUDY_DAY_MINUTES,
} from './study-day/study-day.const';
import type {
  DaySpan,
  ProgramUnit,
  StreamDaySummary,
  StudentDaySummary,
  StudentWork,
  StudyWork,
  YesterdayWork,
} from './study-day/study-day.types';
import type { StudyEvening } from './study-day/study-evening';

type Student = ReadonlyAr<StudentAr>;

/** Сколько сделано за отрезок. */
type Effort = Pick<StudyWork, 'steps' | 'minutes'>;

/**
 * DQS: день потока — кто из студентов занимался и что сделал. «Занимался» —
 * закончил хоть один свой шаг или провёл в занятии от `STUDY_DAY_MINUTES`.
 * Считается по записям студентов и снимку потока, у себя счёт не хранится.
 * Ушедшие не входят. Только читает.
 *
 * @see ./study-day.dqs.test.ts
 */
export class StudyDayDqs {
  private readonly lessons: readonly ProgramUnit[];
  private readonly projects: readonly ProgramUnit[];
  private readonly students: readonly Student[];

  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    students: readonly Student[],
  ) {
    const program = stream.view().contentSnapshot;
    this.lessons = program.flatMap((project) =>
      project.lessons.map(({ lessonTitle: title, stepIds }) => ({
        title,
        stepIds,
      })),
    );
    this.projects = program.map(({ projectTitle: title, lessons }) => ({
      title,
      stepIds: lessons.flatMap((lesson) => lesson.stepIds),
    }));
    this.students = students.filter(
      (it) => !it.isUnconfirmed() && it.outcomeCategory() !== 'abandoned',
    );
  }

  /** Занимавшиеся на отрезке: больше шагов — выше, при равных — дольше. */
  workIn(span: DaySpan): StudentWork[] {
    return this.students
      .flatMap((student) => {
        const effort = this.effort(student, span);
        if (effort === undefined) return [];
        const { userId } = student.view();
        const work = this.work(student, span, effort);
        return [{ studentId: student.uuid, userId, work }];
      })
      .sort((a, b) => StudyDayDqs.byEffort(a.work, b.work));
  }

  /**
   * Сводка вечера; `yesterdaySent` — уходила ли вчерашняя: от этого зависит,
   * о какой части вчерашнего дня люди ещё не знают.
   */
  summary(evening: StudyEvening, yesterdaySent: boolean): StreamDaySummary {
    const today = new Map(
      this.workIn(evening.today).map((it) => [it.studentId, it.work]),
    );
    const rows = this.students.flatMap((student): StudentDaySummary[] => {
      const work = today.get(student.uuid);
      const yesterday = this.yesterday(student, evening, yesterdaySent);
      if (work === undefined && yesterday === undefined) return [];
      const average =
        work === undefined || work.steps === 0
          ? undefined
          : this.average(student, evening.pastDays);
      return [
        {
          studentId: student.uuid,
          userId: student.view().userId,
          ...(work === undefined ? {} : { work }),
          ...(yesterday === undefined ? {} : { yesterday }),
          ...(average === undefined ? {} : { average }),
        },
      ];
    });
    return {
      streamTitle: this.stream.view().title,
      mentorId: this.stream.mentorId(),
      // Закончивший программу раньше уже не учится и в «из 10» не входит
      total: this.students.filter(
        (it) => it.isInProgress() || today.has(it.uuid),
      ).length,
      students: rows.sort(StudyDayDqs.byRow),
    };
  }

  /** Ждёт ли polis конец урока хоть одного студента: счёт отрезка неполон. */
  awaitsStep(span: DaySpan): boolean {
    return this.students.some((it) => new StudentSpan(it, span).awaitsStep());
  }

  /** Сделанное за отрезок; не занимался — `undefined`. */
  private effort(student: Student, span: DaySpan): Effort | undefined {
    const steps = new StudentSpan(student, span).steps.length;
    const minutes = Math.floor(
      student.studyTimeWithin(span.from, span.to) / MINUTE_MS,
    );
    return steps > 0 || minutes >= STUDY_DAY_MINUTES
      ? { steps, minutes }
      : undefined;
  }

  private work(student: Student, span: DaySpan, effort: Effort): StudyWork {
    const own = new StudentSpan(student, span);
    const lesson = this.lessonOf(
      own.steps.at(-1) ?? this.openStep(student, span),
    );
    return {
      ...effort,
      lessons: this.changed(this.lessons, own),
      projects: this.changed(this.projects, own),
      ...(lesson === undefined ? {} : { lesson }),
    };
  }

  /** Шаг, открытый на конец отрезка: мог быть закончен уже после него. */
  private openStep(student: Student, { to }: DaySpan): StepRecord | undefined {
    return student
      .view()
      .steps.findLast(
        ({ issuedAt, completedAt }) =>
          issuedAt < to && (completedAt === undefined || completedAt >= to),
      );
  }

  private lessonOf(step: StepRecord | undefined): string | undefined {
    if (step === undefined) return undefined;
    return this.lessons.find((it) => it.stepIds.includes(step.stepId))?.title;
  }

  private changed(
    units: readonly ProgramUnit[],
    own: StudentSpan,
  ): StudyWork['lessons'] {
    const { finished, started } = own.touched(units);
    return {
      finished: finished.map((it) => it.title),
      started: started.map((it) => it.title),
    };
  }

  private yesterday(
    student: Student,
    evening: StudyEvening,
    sent: boolean,
  ): YesterdayWork | undefined {
    if (!sent) {
      const whole = this.effort(student, evening.yesterdayWhole);
      return whole && { part: 'whole', ...whole };
    }
    const late = this.effort(student, evening.yesterdayLate);
    if (late === undefined) return undefined;
    const told = this.effort(student, evening.yesterdayBeforeSummary);
    // «ещё» — только если о шагах вчера уже писали: минуты открытого занятия
    // досчитываются задним числом и сами по себе ничего не говорят
    const more = told !== undefined && told.steps > 0;
    return { part: more ? 'more' : 'late', ...late };
  }

  /** Шагов в среднем за день занятий; дней мало или шагов в них нет — `undefined`. */
  private average(
    student: Student,
    days: readonly DaySpan[],
  ): number | undefined {
    const studied = days.flatMap((day) => this.effort(student, day) ?? []);
    if (studied.length < AVERAGE_MIN_STUDY_DAYS) return undefined;
    const steps = studied.reduce((sum, day) => sum + day.steps, 0);
    return Math.round(steps / studied.length) || undefined;
  }

  /** Сначала занимавшиеся сегодня, за ними — те, у кого только вчерашнее. */
  private static byRow(a: StudentDaySummary, b: StudentDaySummary): number {
    if (a.work !== undefined && b.work !== undefined) {
      return StudyDayDqs.byEffort(a.work, b.work);
    }
    if (a.work !== undefined) return -1;
    if (b.work !== undefined) return 1;
    return a.yesterday === undefined || b.yesterday === undefined
      ? 0
      : StudyDayDqs.byEffort(a.yesterday, b.yesterday);
  }

  private static byEffort(a: Effort, b: Effort): number {
    return b.steps - a.steps || b.minutes - a.minutes;
  }
}
