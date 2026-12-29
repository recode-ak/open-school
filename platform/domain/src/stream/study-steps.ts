import type { AppTaskRow } from '@o-scl/domain/projects/contract';
import type { StreamPolisStep } from './stream-polis.types';
import type { StudentAr } from './student/student.ar';
import type {
  ProjectGoal,
  StudentGoal,
  StudyLinks,
} from './student/student.state';
import type { StudySource } from './study-goals.types';
import { STUDY_LESSON } from './study-tasks.const';
import { StudyWords } from './study-words';

/**
 * Шаги учёбы одной записи по порядку. С каждым шагом меняются её ссылки на
 * polis, и шаг несёт их с собой: дошли до него — их и хранит запись.
 */
export class StudySteps {
  private readonly steps: StreamPolisStep[] = [];
  private links: StudyLinks;

  constructor(
    private readonly source: StudySource,
    private readonly student: StudentAr,
  ) {
    this.links = student.study();
  }

  all(): readonly StreamPolisStep[] {
    return this.steps;
  }

  openStudent(): StudentGoal | undefined {
    return this.links.goals.findLast(({ closed }) => !closed);
  }

  openProject(): ProjectGoal | undefined {
    return this.openStudent()?.projects.findLast(({ closed }) => !closed);
  }

  openLesson(): StudyLinks['lesson'] {
    return this.links.lesson;
  }

  addStudent(result: string): void {
    const { ids, names } = this.source;
    const goalId = ids.studentGoalId(
      this.student.uuid,
      this.links.goals.length + 1,
    );
    const { userId } = this.student.view();
    const input = {
      projectId: goalId,
      polisId: ids.polisId,
      managerId: this.managerId(),
      name: StudyWords.studentGoal(names?.get(userId)),
      result,
    };
    this.links = {
      ...this.links,
      goals: [...this.links.goals, { goalId, projects: [] }],
    };
    this.steps.push({ name: 'createProject', input, study: this.mark() });
  }

  /** Заводят проект, когда студент его уже проходит: сразу «в работе». */
  addProject(projectId: string, name: string, result: string): void {
    const open = this.openStudent();
    if (open === undefined) return;
    const same = this.links.goals
      .flatMap(({ projects }) => projects)
      .filter((it) => it.projectId === projectId);
    const goalId = this.source.ids.studyGoalId(
      this.student.uuid,
      projectId,
      same.length + 1,
    );
    const input = {
      goalId: open.goalId,
      projectId: goalId,
      managerId: this.managerId(),
      name,
      result,
    };
    this.changeOpen((goal) => ({
      ...goal,
      projects: [...goal.projects, { goalId, projectId }],
    }));
    const study = this.mark();
    this.steps.push(
      { name: 'addGoal', input, study },
      { name: 'startGoal', input: { projectId: goalId }, study },
    );
  }

  /** Ждёт с выдачи первого шага урока. */
  addLesson(lessonId: string, stepIds: readonly string[], text: string): void {
    const times = this.student
      .view()
      .steps.filter(({ stepId }) => stepIds.includes(stepId))
      .map(({ issuedAt }) => issuedAt);
    this.links = {
      ...this.links,
      lesson: { lessonId, since: Math.min(...times) },
    };
    const row = this.row(text);
    if (row === undefined) return;
    const input = { ...row, kind: STUDY_LESSON, quiet: true as const };
    this.steps.push({ name: 'openAppTask', input, study: this.mark() });
  }

  /** Открытый урок задачей приложения; его или его проекта нет — нет и её. */
  row(text: string): AppTaskRow | undefined {
    const { lesson } = this.links;
    const project = this.openProject();
    if (lesson === undefined || project === undefined) return undefined;
    const { uuid: studentId } = this.student;
    const { userId, streamId } = this.student.view();
    const { lessonId, since } = lesson;
    return {
      key: this.key(lessonId),
      text,
      refs: { streamId, studentId, lessonId },
      personIds: [userId],
      polisId: this.source.ids.polisId,
      goalId: project.goalId,
      since,
    };
  }

  closeLesson(outcome: 'done' | 'cancelled'): void {
    const { lesson, goals } = this.links;
    if (lesson === undefined) return;
    this.links = { goals };
    this.steps.push({
      name: 'closeAppTask',
      input: { kind: STUDY_LESSON, key: this.key(lesson.lessonId), outcome },
      study: this.mark(),
    });
  }

  completeProject(words: string): void {
    this.close(this.closeOpenProject(), { words });
  }

  stopProject(reason: string): void {
    this.close(this.closeOpenProject(), { reason });
  }

  completeStudent(words: string): void {
    this.close(this.closeOpenStudent(), { words });
  }

  stopStudent(reason: string): void {
    this.close(this.closeOpenStudent(), { reason });
  }

  private close(
    projectId: string | undefined,
    how: { readonly words: string } | { readonly reason: string },
  ): void {
    if (projectId === undefined) return;
    const study = this.mark();
    this.steps.push(
      'words' in how
        ? { name: 'completeProject', input: { projectId, ...how }, study }
        : { name: 'stopProject', input: { projectId, ...how }, study },
    );
  }

  /** Отмечает цель проекта закрытой и отдаёт её id. */
  private closeOpenProject(): string | undefined {
    const project = this.openProject();
    if (project === undefined) return undefined;
    this.changeOpen((goal) => ({
      ...goal,
      projects: goal.projects.map((it) =>
        it.goalId === project.goalId ? { ...it, closed: true } : it,
      ),
    }));
    return project.goalId;
  }

  /** То же с целью студента. */
  private closeOpenStudent(): string | undefined {
    const goal = this.openStudent();
    this.changeOpen((it) => ({ ...it, closed: true }));
    return goal?.goalId;
  }

  private changeOpen(change: (goal: StudentGoal) => StudentGoal): void {
    const open = this.openStudent();
    this.links = {
      ...this.links,
      goals: this.links.goals.map((it) =>
        it.goalId === open?.goalId ? change(it) : it,
      ),
    };
  }

  private mark() {
    return { studentId: this.student.uuid, links: this.links };
  }

  private key(lessonId: string): string {
    return `${this.student.uuid}:${lessonId}`;
  }

  private managerId(): string {
    return this.source.stream.mentorId();
  }
}
