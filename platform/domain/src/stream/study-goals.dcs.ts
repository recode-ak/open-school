import type { ContentSnapshot } from '@o-scl/domain/course/contract';
import type { AppTaskRow } from '@o-scl/domain/projects/contract';
import type { StreamPolisStep } from './stream-polis.types';
import type { StudentAr } from './student/student.ar';
import type { StudyPlace, StudySource } from './study-goals.types';
import { StudySteps } from './study-steps';
import { StudyWords } from './study-words';

/**
 * Учёба студента в polis: цель студента, внутри неё цель учебного проекта, в
 * ней урок — задача приложения. Что открыто в polis, помнит запись
 * (`StudentAr.study`), где студент сейчас — его шаги и снимок программы;
 * разница между ними и есть шаги polis. Шаги идут от приложения.
 *
 * @see ./study-goals.dcs.test.ts
 */
export class StudyGoalsDcs {
  private readonly program: ContentSnapshot;

  constructor(private readonly source: StudySource) {
    this.program = source.stream.view().contentSnapshot;
  }

  /**
   * Привести polis к месту студента: лишнее закрыть, недостающее завести.
   * Запись — уже после перемены. Зачисленному и заявке целей не заводят; место
   * неизвестно (текущего шага нет в программе) — не трогают ничего.
   */
  bring(student: StudentAr): readonly StreamPolisStep[] {
    const { stream } = this.source;
    const isLearning = student.isLearning() && stream.isRunning();
    if (student.isInProgress() && !isLearning) return [];
    if (isLearning && !stream.hasStep(student.currentStepId())) return [];
    const place = isLearning ? this.place(student) : undefined;
    const steps = new StudySteps(this.source, student);
    this.closeStale(steps, student, place);
    if (isLearning) this.open(steps, student, place);
    else this.closeStudent(steps, student);
    return steps.all();
  }

  /** Сменился ли урок студента: шаг внутри урока в polis не пишут. */
  movesLesson(before: StudentAr, after: StudentAr): boolean {
    return this.place(before)?.lessonId !== this.place(after)?.lessonId;
  }

  /**
   * Открытый урок учащегося — строкой сверки. Урока нет в программе — строки
   * нет: сверка закроет его как `cancelled`.
   */
  lessonRow(student: StudentAr): AppTaskRow | undefined {
    const { lesson } = student.study();
    const project = this.projectOf(lesson?.lessonId);
    if (!lesson || !project || !student.isLearning()) return undefined;
    return new StudySteps(this.source, student).row(
      this.titleOf(project, lesson.lessonId),
    );
  }

  /** Урок текущего незавершённого шага; нет — программа пройдена. */
  private place(student: StudentAr): StudyPlace | undefined {
    const stepId = student.currentStepId();
    if (student.hasCompleted(stepId)) return undefined;
    return this.source.stream.stepPlace(stepId);
  }

  /** Закрыть урок и проект, в которых студента больше нет. */
  private closeStale(
    steps: StudySteps,
    student: StudentAr,
    place: StudyPlace | undefined,
  ): void {
    const { lesson } = student.study();
    if (lesson && lesson.lessonId !== place?.lessonId) {
      const whole = new StudyWords(this.program, student);
      const isPassed = whole.hasPassed(lesson.lessonId);
      steps.closeLesson(isPassed ? 'done' : 'cancelled');
    }
    const project = steps.openProject();
    if (project && project.projectId !== place?.projectId) {
      const words = this.projectWords(project.projectId, student);
      if (words.isDone()) steps.completeProject(words.projectDone());
      else steps.stopProject(words.stopped());
    }
  }

  private closeStudent(steps: StudySteps, student: StudentAr): void {
    if (steps.openStudent() === undefined) return;
    const words = new StudyWords(this.program, student);
    const isPassed = student.outcome() !== undefined && words.isDone();
    if (isPassed) steps.completeStudent(words.programDone());
    else steps.stopStudent(words.stopped());
  }

  private open(
    steps: StudySteps,
    student: StudentAr,
    place: StudyPlace | undefined,
  ): void {
    if (steps.openStudent() === undefined) {
      steps.addStudent(new StudyWords(this.program, student).programResult());
    }
    const project = this.projectOf(place?.lessonId);
    if (place === undefined || project === undefined) return;
    const { projectId, projectTitle } = project;
    if (steps.openProject() === undefined) {
      const words = this.projectWords(projectId, student);
      const result = words.projectResult(projectTitle);
      steps.addProject(projectId, StudyWords.title(projectTitle), result);
    }
    if (steps.openLesson() === undefined) {
      const { lessonId } = place;
      const stepIds =
        project.lessons.find((it) => it.lessonId === lessonId)?.stepIds ?? [];
      steps.addLesson(lessonId, stepIds, this.titleOf(project, lessonId));
    }
  }

  private projectWords(projectId: string, student: StudentAr): StudyWords {
    const part = this.program.filter((it) => it.projectId === projectId);
    return new StudyWords(part, student);
  }

  private projectOf(
    lessonId: string | undefined,
  ): ContentSnapshot[number] | undefined {
    return this.program.find(({ lessons }) =>
      lessons.some((it) => it.lessonId === lessonId),
    );
  }

  private titleOf(project: ContentSnapshot[number], lessonId: string): string {
    const lesson = project.lessons.find((it) => it.lessonId === lessonId);
    return StudyWords.lesson(lesson?.lessonTitle ?? '');
  }
}
