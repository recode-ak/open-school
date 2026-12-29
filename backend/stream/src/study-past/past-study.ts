import {
  type StreamAr,
  type StreamParticipant,
  type StreamPolisStep,
  type StudentAr,
  StudyGoalsDcs,
  type StudyPolisIds,
} from '@o-scl/domain/stream';
import type { AbandonCause } from '@o-scl/domain/stream/contract';
import type { Timestamp } from 'dmg-core';
import { PastLeaving } from './past-leaving';
import { PastMoments } from './past-moments';
import type {
  PastClosed,
  PastGoal,
  PastLesson,
  PastProject,
  PastStudentGoal,
  PastStudyTree,
  StudyPastLinks,
} from './study-past.types';

type About = {
  readonly stream: StreamAr;
  readonly student: StudentAr;
  readonly ids: StudyPolisIds;
  readonly names: ReadonlyMap<string, string>;
  /** Участник в polis; нет — дни только школьные. */
  readonly participant: StreamParticipant | undefined;
};

type GoalInput = Extract<
  StreamPolisStep,
  { name: 'createProject' | 'addGoal' }
>['input'];

/** Черновик дерева: шаги правил учёбы дописывают его по одному. */
type Draft<T> = { -readonly [K in keyof T]: T[K] };
type ProjectDraft = Draft<Omit<PastProject, 'lessons'>> & {
  lessons: Draft<PastLesson>[];
};
type GoalDraft = Draft<Omit<PastStudentGoal, 'projects'>> & {
  projects: ProjectDraft[];
};

/**
 * Учёба одной записи за всё время: какие цели и уроки были, какими днями и чем
 * кончились. Состав, имена и слова — от `StudyGoalsDcs`, дни — от шагов записи,
 * день ухода и исхода — из polis: он вернее школьного.
 */
export class PastStudy {
  private readonly moments: PastMoments;
  private readonly goals: GoalDraft[] = [];
  private readonly causes: AbandonCause[] = [];
  private readonly unknown = new Set<string>();
  private last: StreamPolisStep['study'];

  constructor(private readonly about: About) {
    this.moments = new PastMoments(about.stream, about.student);
  }

  tree(): PastStudyTree {
    const { stream, student } = this.about;
    const { uuid } = student;
    const problems = [
      ...(student.begun() ? [`${uuid}: действие начато и не кончено`] : []),
      ...(student.study().goals.length > 0
        ? [`${uuid}: ссылки на учёбу уже есть`]
        : []),
      ...(student.isLearning() && !stream.isRunning()
        ? [`${uuid}: поток не идёт, а учёба открыта`]
        : []),
      ...this.moments.problems(),
    ];
    if (problems.length > 0) {
      return { goals: [], problems, causes: [], isShifted: false };
    }
    this.replay();
    const links: StudyPastLinks | undefined = this.last && {
      ...this.last,
      version: student.view().version,
    };
    return {
      goals: this.goals,
      problems: [...this.unknown],
      causes: this.causes,
      isShifted: !student.isInProgress() && this.isShifted(),
      ...(links && { links }),
    };
  }

  private replay(): void {
    const { ids, names } = this.about;
    const goals = new StudyGoalsDcs({
      stream: this.moments.stream,
      ids,
      names,
    });
    const links = () => this.last?.links ?? this.about.student.study();
    for (const student of this.moments.all(links)) {
      for (const step of goals.bring(student)) {
        this.apply(step, student);
        this.last = step.study;
      }
    }
  }

  private apply(step: StreamPolisStep, student: StudentAr): void {
    const goal = this.goals.at(-1);
    const project = goal?.projects.at(-1);
    const lesson = project?.lessons.at(-1);
    switch (step.name) {
      case 'createProject': {
        const { polisId } = step.input;
        const personId = student.view().userId;
        const own = PastStudy.goalOf(step.input);
        this.goals.push({ goal: own, polisId, personId, projects: [] });
        return;
      }
      case 'addGoal':
        goal?.projects.push({
          goal: PastStudy.goalOf(step.input),
          lessons: [],
        });
        return;
      case 'openAppTask': {
        const { lesson: opened } = step.study?.links ?? {};
        if (opened === undefined) return;
        const { lessonId, since } = opened;
        const from = this.from(since, student);
        project?.lessons.push({ lessonId, row: step.input, from });
        return;
      }
      case 'closeAppTask': {
        if (lesson === undefined) return;
        lesson.outcome = step.input.outcome === 'done' ? 'done' : 'cancelled';
        lesson.to =
          lesson.outcome === 'done'
            ? this.passedOn(lesson.lessonId)
            : this.endOf(student);
        return;
      }
      case 'completeProject': {
        const isStudent = step.input.projectId === goal?.goal.projectId;
        const days = project?.lessons.flatMap(({ to }) => to ?? []) ?? [];
        const day = isStudent
          ? this.endOf(student)
          : (days.toSorted().at(-1) ?? this.endOf(student));
        const words = step.input.words ?? '';
        this.close(step.input.projectId, { outcome: 'completed', day, words });
        return;
      }
      case 'stopProject': {
        const day = this.endOf(student);
        const { projectId } = step.input;
        const leaving = this.leaving(student);
        if (leaving !== undefined && projectId === goal?.goal.projectId) {
          this.count(leaving);
        }
        const reason = leaving?.reason(step.input.reason) ?? step.input.reason;
        this.close(projectId, { outcome: 'stopped', day, reason });
        return;
      }
      // Ход ставит сам вызов переноса: `StudyPast.projectCalls`
      case 'startGoal':
        return;
      default:
        throw new Error(`Учёба: неожиданный шаг ${step.name}`);
    }
  }

  /** Уход, которым кончилась цель; кончилась иначе — нет. */
  private leaving(student: StudentAr): PastLeaving | undefined {
    if (student.isInProgress() || student.outcome() !== undefined) {
      return undefined;
    }
    const { student: now } = this.about;
    // Возврат причину стирает: записанная — только о последнем уходе
    const isLast = student.stays().length === now.stays().length;
    const written = now.view().abandonDetails?.cause;
    return new PastLeaving(student, isLast ? written : undefined);
  }

  /** Один уход — одна цель студента. */
  private count({ cause }: PastLeaving): void {
    if (cause !== undefined) this.causes.push(cause);
    else {
      this.unknown.add(`${this.about.student.uuid}: причина ухода не записана`);
    }
  }

  /** Без id цель не найти на повторе, поэтому пропуск — ошибка расчёта. */
  private static goalOf(input: GoalInput): PastGoal {
    const { projectId, managerId, name, result } = input;
    if (projectId === undefined || managerId === undefined) {
      throw new Error(`Учёба: цель без id или руководителя — ${projectId}`);
    }
    return { projectId, managerId, name, result };
  }

  private close(projectId: string, closed: PastClosed): void {
    const goal = this.goals.at(-1);
    const project = goal?.projects.at(-1);
    if (goal?.goal.projectId === projectId) goal.closed = closed;
    else if (project?.goal.projectId === projectId) project.closed = closed;
  }

  /** Урок начат с выдачи его первого шага, а у вернувшегося — не раньше возврата. */
  private from(since: Timestamp, student: StudentAr): string {
    const stays = student.stays();
    const back = stays.length > 1 ? (stays.at(-1)?.from ?? 0) : 0;
    return PastStudy.day(Math.max(since, back));
  }

  /** Когда пройден последний шаг урока. */
  private passedOn(lessonId: string): string {
    const { student } = this.about;
    const own = this.moments.stepIdsOf(lessonId);
    const times = student
      .view()
      .steps.filter(({ stepId }) => own.includes(stepId))
      .map(({ issuedAt, completedAt }) => completedAt ?? issuedAt);
    return PastStudy.day(Math.max(...times));
  }

  /** День ухода или исхода, но не раньше последнего дня учёбы. */
  private endOf(student: StudentAr): string {
    const named = this.namedEnd(student);
    const studied = PastStudy.studiedOn(student);
    return studied > named ? studied : named;
  }

  private isShifted(): boolean {
    const { student } = this.about;
    if (student.hasNoSteps()) return false;
    return PastStudy.studiedOn(student) > this.namedEnd(student);
  }

  private namedEnd(student: StudentAr): string {
    const { participant } = this.about;
    const { completedAt, updatedAt } = student.view();
    if (student.outcome() !== undefined) {
      return (
        participant?.outcome?.happened?.day ??
        PastStudy.day(completedAt ?? updatedAt)
      );
    }
    const stay = student.stays().at(-1);
    const period = participant?.periods.find(
      ({ periodId }) => periodId === stay?.periodId,
    );
    return (
      period?.gone?.happened?.day ?? PastStudy.day(stay?.gone?.at ?? updatedAt)
    );
  }

  private static studiedOn(student: StudentAr): string {
    const times = student
      .view()
      .steps.map(({ issuedAt, completedAt }) => completedAt ?? issuedAt);
    return PastStudy.day(Math.max(0, ...times));
  }

  /** День по UTC: так дни считает polis. */
  private static day(at: Timestamp): string {
    return new Date(at).toISOString().slice(0, 10);
  }
}
