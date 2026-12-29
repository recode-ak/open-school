import type { ReadonlyAr } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import type { StepRecord } from './student/student.state';
import { MINUTE_MS } from './student/student.types';
import { StudentPlaceDqs } from './student-place.dqs';
import { StudentSpan } from './study-day/student-span';
import {
  AVERAGE_MIN_STUDY_DAYS,
  STUDY_DAY_MINUTES,
} from './study-day/study-day.const';
import type {
  AbsentRow,
  DaySpan,
  ProgramUnit,
  StreamDaySummary,
  StudentDaySummary,
  StudentWork,
  StudiedRow,
  StudyWork,
} from './study-day/study-day.types';
import type { StudyEvening } from './study-day/study-evening';

type Student = ReadonlyAr<StudentAr>;

/** Сколько сделано за отрезок. */
type Effort = Pick<StudyWork, 'steps' | 'minutes'>;

/** Занимавшийся на отрезке и его работа. */
type Studied = { readonly student: Student; readonly work: StudyWork };

/**
 * DQS: день потока — кто из студентов занимался и что сделал. «Занимался» —
 * закончил хоть один свой шаг или провёл в занятии от `STUDY_DAY_MINUTES`.
 * Считается по записям студентов и снимку потока, у себя счёт не хранится.
 * Ушедшие не входят, если не позвать всех (`everyone`). Только читает.
 *
 * @see ./study-day.dqs.test.ts
 */
export class StudyDayDqs {
  /** Проекты программы по порядку. */
  readonly projects: readonly ProgramUnit[];
  /** Студенты потока без ждущих ответа polis и, если не сказано иное, без ушедших. */
  readonly students: readonly Student[];
  private readonly lessons: readonly ProgramUnit[];

  constructor(
    private readonly stream: ReadonlyAr<StreamAr>,
    students: readonly Student[],
    who: 'studying' | 'everyone' = 'studying',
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
      (it) =>
        !it.isUnconfirmed() &&
        (who === 'everyone' || it.outcomeCategory() !== 'abandoned'),
    );
  }

  /** Занимавшиеся на отрезке: больше шагов — выше, при равных — дольше. */
  workIn(span: DaySpan): StudentWork[] {
    return this.studiedIn(span).map(({ student, work }) => ({
      ...StudyDayDqs.person(student),
      work,
    }));
  }

  /** Сколько из этих дней занимался каждый; ни одного — записи нет. */
  studyDays(days: readonly DaySpan[]): ReadonlyMap<string, number> {
    const counts = new Map<string, number>();
    for (const { student } of days.flatMap((day) => this.studiedIn(day))) {
      counts.set(student.uuid, (counts.get(student.uuid) ?? 0) + 1);
    }
    return counts;
  }

  /** Сводка вечера: студенту — о его дне, ментору — о каждом в потоке. */
  summary(evening: StudyEvening): StreamDaySummary {
    const today = this.studiedIn(evening.today);
    const studied = new Set(today.map((it) => it.student.uuid));
    const absent = this.students.filter(
      (it) => !studied.has(it.uuid) && this.isExpected(it, evening.today),
    );
    // «Вчера» стоит рядом с «из 10» и считается по тем же людям
    const counted = new Set([...studied, ...absent.map((it) => it.uuid)]);
    const yesterday = this.studiedIn(evening.yesterday).filter((it) =>
      counted.has(it.student.uuid),
    );
    return {
      streamTitle: this.stream.view().title,
      mentorId: this.stream.mentorId(),
      total: today.length + absent.length,
      studiedYesterday: yesterday.length,
      students: today.map((it) => this.toStudent(it, evening)),
      studied: today.map((it) => this.studiedRow(it, evening)),
      absent: this.absentRows(absent, evening),
    };
  }

  /** Ждёт ли polis конец урока хоть одного студента: счёт отрезка неполон. */
  awaitsStep(span: DaySpan): boolean {
    return this.students.some((it) => new StudentSpan(it, span).awaitsStep());
  }

  /** Есть ли студенту что учить: программа пройдена — ход за ментором. */
  hasWork(student: Student, span: DaySpan): boolean {
    return (
      student.isInProgress() &&
      this.place(student, span).place?.status !== 'programDone'
    );
  }

  /** Место в программе на конец отрезка; шагов ещё не было — поля нет. */
  place(student: Student, { to }: DaySpan): Pick<StudiedRow, 'place'> {
    const { contentSnapshot } = this.stream.view();
    const place = new StudentPlaceDqs(contentSnapshot, student).at(to);
    return place === undefined ? {} : { place };
  }

  /**
   * Ждут ли от студента занятий в этот день. На паузе — нет: школа обещала о
   * простое не писать.
   */
  private isExpected(student: Student, span: DaySpan): boolean {
    return (
      this.hasWork(student, span) && student.pauseAt(span.to) === undefined
    );
  }

  private studiedIn(span: DaySpan): Studied[] {
    return this.students
      .flatMap((student): Studied[] => {
        const effort = this.effort(student, span);
        return effort === undefined
          ? []
          : [{ student, work: this.work(student, span, effort) }];
      })
      .sort(
        ({ work: a }, { work: b }) =>
          b.steps - a.steps || b.minutes - a.minutes,
      );
  }

  /** «Вчера» и среднее — только к сегодняшним шагам: рядом с нулём они упрёк. */
  private toStudent(
    { student, work }: Studied,
    { yesterday, pastDays }: StudyEvening,
  ): StudentDaySummary {
    const row = { ...StudyDayDqs.person(student), work };
    if (work.steps === 0) return row;
    const before = new StudentSpan(student, yesterday).steps.length;
    const average = this.average(student, pastDays);
    return {
      ...row,
      ...(before === 0 ? {} : { yesterday: before }),
      ...(average === undefined ? {} : { average }),
    };
  }

  private studiedRow(
    { student, work }: Studied,
    { today }: StudyEvening,
  ): StudiedRow {
    const { finished } = new StudentSpan(student, today).touched(this.projects);
    return {
      ...StudyDayDqs.person(student),
      steps: work.steps,
      minutes: work.minutes,
      finishedLessons: work.lessons.finished.length,
      finishedProjects: finished.map((it) => this.projects.indexOf(it) + 1),
      ...this.place(student, today),
    };
  }

  private absentRows(
    students: readonly Student[],
    evening: StudyEvening,
  ): AbsentRow[] {
    const { today, yesterday } = evening;
    return students
      .map((student) => {
        const past = { from: 0, to: today.from };
        const at = new StudentSpan(student, past).steps.at(-1)?.completedAt;
        return { student, at };
      })
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
      .map(({ student, at }) => ({
        ...StudyDayDqs.person(student),
        ...this.place(student, today),
        ...(at !== undefined && {
          lastStep: {
            day: evening.dayOf(at),
            isYesterday: at >= yesterday.from,
          },
        }),
      }));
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

  private static person(student: Student) {
    return { studentId: student.uuid, userId: student.view().userId };
  }
}
