import {
  type ContentSnapshot,
  ContentSnapshotTree,
} from '@o-scl/domain/course/contract';
import type { ReadonlyAr, Timestamp } from 'dmg-core';
import type { SchoolDay } from './school-day';
import type { Standing } from './stream-progress.types';
import { DurationSample } from './student/duration-sample';
import type { StudentAr } from './student/student.ar';
import type { StepRecord } from './student/student.state';
import type {
  CurrentStep,
  LagInfo,
  LessonSteps,
  NavigationTree,
  NodeStatus,
  Progress,
  StepHistoryEntry,
  StepNode,
  StepPosition,
  StepTimeBand,
  StudentCard,
} from './student/student.types';

type Student = ReadonlyAr<StudentAr>;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const NO_PROGRESS: Progress = { completed: 0, total: 0, percent: 0 };

/** Границы диапазонов времени на шаг, минут: `[0,1) [1,5) [5,15) [15,∞)`. */
const STEP_TIME_BOUNDS = [1, 5, 15] as const;

function progressOf(completed: number, total: number): Progress {
  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

function stepsOf(student: Student): StepRecord[] {
  return student.view().steps;
}

function completedIds(student: Student): Set<string> {
  return new Set(
    stepsOf(student)
      .filter((step) => step.status === 'completed')
      .map((step) => step.stepId),
  );
}

/** Статус шага в дереве: завершён / выдан (текущий) / закрыт. */
function nodesOf(stepIds: readonly string[], student: Student): StepNode[] {
  const statuses = new Map(
    stepsOf(student).map((step) => [step.stepId, step.status]),
  );
  return stepIds.map((stepId, index) => {
    const status = statuses.get(stepId);
    const node: NodeStatus =
      status === 'completed'
        ? 'completed'
        : status === 'issued'
          ? 'current'
          : 'locked';
    return { stepId, status: node, index: index + 1 };
  });
}

/**
 * DQS: прогресс студента по снимку контента потока — прогресс, дерево
 * навигации, статистика времени, карточка. Только читает; отставание
 * приходит аргументом. Считаются только шаги, которые есть в переданном
 * снимке (полный поток или его часть).
 */
export class StudentProgressDqs {
  constructor(
    private readonly snapshot: ContentSnapshot,
    private readonly student: Student,
  ) {}

  /** Прогресс по шагам: завершено из общего числа шагов снимка. */
  computeProgress(): Progress {
    const inSnapshot = new Set(
      this.snapshot.flatMap((p) => p.lessons.flatMap((l) => l.stepIds)),
    );
    const done = stepsOf(this.student).filter(
      (step) => step.status === 'completed' && inSnapshot.has(step.stepId),
    ).length;
    return progressOf(done, new ContentSnapshotTree(this.snapshot).stepCount());
  }

  /**
   * Ждёт итога: учится, а все шаги снимка пройдены (в том числе зачтены
   * синхронизацией). Состояние, а не событие: синхронизация, добавившая шаги,
   * его снимает, постановка итога — тоже. Пустой снимок — не ждёт.
   */
  awaitsOutcome(): boolean {
    if (!this.student.isInProgress()) return false;
    const { completed, total } = this.computeProgress();
    return total > 0 && completed === total;
  }

  /**
   * Положение записи на момент `at`: ушёл — `left`, завершил — знак исхода;
   * учащийся, прошедший программу, — `awaiting_outcome` при любом отставании
   * (у него отставание бессмысленно, а ментору нужно действие — даже на
   * паузе); на паузе — `paused` при любом отставании (К-5); остальные — по
   * уровню отставания. Отставание не задано (запись вне состава потока) —
   * `on_track`.
   */
  standing(at: Timestamp, lag?: LagInfo): Standing {
    if (this.student.outcomeCategory() === 'abandoned') return 'left';
    const sign = this.student.moduleSign();
    if (sign !== undefined) return sign;
    if (this.awaitsOutcome()) return 'awaiting_outcome';
    if (this.student.pauseAt(at) !== undefined) return 'paused';
    return lag?.lagLevel ?? 'on_track';
  }

  /**
   * История шагов по возрастанию выдачи: даты, время в занятиях
   * (`studyTimeOf`), зачёт синхронизацией и позиция в снимке. Шаг вне снимка
   * остаётся в истории без позиции.
   */
  buildStepHistory(): StepHistoryEntry[] {
    return [...stepsOf(this.student)]
      .sort((a, b) => a.issuedAt - b.issuedAt)
      .map((step) => ({
        stepId: step.stepId,
        issuedAt: step.issuedAt,
        completedAt: step.completedAt,
        studyMs: this.student.studyTimeOf(step.stepId),
        credited: step.completionSource !== undefined,
        position: this.stepPosition(step.stepId) ?? undefined,
      }));
  }

  /** Дерево навигации: проекты → уроки → шаги со статусами completed/current/locked. */
  buildNavigationTree(): NavigationTree {
    return {
      projects: this.snapshot.map((project) => {
        let completedLessons = 0;
        let hasCurrent = false;
        const lessons = project.lessons.map((lesson) => {
          const steps = nodesOf(lesson.stepIds, this.student);
          const completedSteps = steps.filter(
            (s) => s.status === 'completed',
          ).length;
          const hasCurrentStep = steps.some((s) => s.status === 'current');
          if (completedSteps > 0) completedLessons++;
          if (hasCurrentStep) hasCurrent = true;
          const status: NodeStatus = steps.every(
            (s) => s.status === 'completed',
          )
            ? 'completed'
            : hasCurrentStep
              ? 'current'
              : 'locked';
          return {
            lessonId: lesson.lessonId,
            title: lesson.lessonTitle,
            status,
            completedSteps,
            totalSteps: lesson.stepIds.length,
            steps,
          };
        });
        const status: NodeStatus =
          completedLessons === project.lessons.length && !hasCurrent
            ? 'completed'
            : hasCurrent
              ? 'current'
              : 'locked';
        return {
          projectId: project.projectId,
          title: project.projectTitle,
          status,
          completedLessons,
          totalLessons: project.lessons.length,
          lessons,
        };
      }),
    };
  }

  /** Шаги урока с заголовками и индексами (с 1); урока нет — `null`. */
  buildLessonSteps(lessonId: string): LessonSteps | null {
    for (const [pi, project] of this.snapshot.entries()) {
      for (const [li, lesson] of project.lessons.entries()) {
        if (lesson.lessonId !== lessonId) continue;
        return {
          lessonTitle: lesson.lessonTitle,
          lessonIndex: li + 1,
          projectTitle: project.projectTitle,
          projectIndex: pi + 1,
          steps: nodesOf(lesson.stepIds, this.student),
        };
      }
    }
    return null;
  }

  /** Прогресс проекта: сколько его уроков завершены (все шаги урока выполнены). */
  computeProjectLevelProgress(projectIndex: number): Progress {
    const project = this.snapshot[projectIndex];
    if (!project) return NO_PROGRESS;
    const done = completedIds(this.student);
    return progressOf(
      project.lessons.filter((l) => l.stepIds.every((id) => done.has(id)))
        .length,
      project.lessons.length,
    );
  }

  /** Прогресс по проектам: сколько проектов завершены (все уроки выполнены). */
  computeStreamProjectProgress(): Progress {
    const done = completedIds(this.student);
    return progressOf(
      this.snapshot.filter((p) =>
        p.lessons.every((l) => l.stepIds.every((id) => done.has(id))),
      ).length,
      this.snapshot.length,
    );
  }

  /**
   * Прогресс в уроке шага. Урок ищется по самому шагу, а не по заголовку:
   * заголовки уроков в снимке не уникальны.
   */
  getStepLessonProgress(stepId: string): Progress {
    const lesson = this.snapshot
      .flatMap((p) => p.lessons)
      .find((l) => l.stepIds.includes(stepId));
    if (!lesson) return NO_PROGRESS;
    const done = completedIds(this.student);
    return progressOf(
      lesson.stepIds.filter((id) => done.has(id)).length,
      lesson.stepIds.length,
    );
  }

  /**
   * Позиция шага в снимке: индексы (с 1), заголовки, число шагов урока.
   * Шага нет — `null`. Свой разбор индексов шага: домен не импортирует
   * чужой индекс.
   */
  stepPosition(stepId: string): StepPosition | null {
    for (const [pi, project] of this.snapshot.entries()) {
      for (const [li, lesson] of project.lessons.entries()) {
        const index = lesson.stepIds.indexOf(stepId);
        if (index === -1) continue;
        return {
          projectIndex: pi + 1,
          projectTitle: project.projectTitle,
          lessonIndex: li + 1,
          lessonTitle: lesson.lessonTitle,
          stepIndex: index + 1,
          totalSteps: lesson.stepIds.length,
        };
      }
    }
    return null;
  }

  /**
   * Текущий шаг живой записи в порядке программы: первый выданный и не
   * завершённый шаг снимка — адрес шага, заголовок и номер урока. Программа
   * пройдена, шаг вне снимка или запись не живая — `undefined`.
   */
  currentStep(): CurrentStep | undefined {
    if (!this.student.isInProgress()) return undefined;
    const issued = new Set(
      stepsOf(this.student)
        .filter((step) => step.status === 'issued')
        .map((step) => step.stepId),
    );
    for (const project of this.snapshot) {
      for (const [li, lesson] of project.lessons.entries()) {
        const stepId = lesson.stepIds.find((id) => issued.has(id));
        if (stepId === undefined) continue;
        return {
          projectId: project.projectId,
          lessonId: lesson.lessonId,
          stepId,
          lessonTitle: lesson.lessonTitle,
          lessonIndex: li + 1,
        };
      }
    }
    return undefined;
  }

  /**
   * Завершённые шаги по диапазонам времени на шаг (`STEP_TIME_BOUNDS`):
   * все диапазоны, и пустые тоже; шаг без времени (`studyTimeOf`) не считается.
   */
  computeStepTimeBands(): StepTimeBand[] {
    const bands: StepTimeBand[] = [0, ...STEP_TIME_BOUNDS].map(
      (fromMinutes, index) => {
        const toMinutes = STEP_TIME_BOUNDS[index];
        return toMinutes === undefined
          ? { fromMinutes, count: 0 }
          : { fromMinutes, toMinutes, count: 0 };
      },
    );
    for (const step of stepsOf(this.student)) {
      const duration = this.student.studyTimeOf(step.stepId);
      if (duration === undefined) continue;
      const minutes = duration / MINUTE_MS;
      const band = bands.findLast((one) => minutes >= one.fromMinutes);
      if (band !== undefined) band.count++;
    }
    return bands;
  }

  /**
   * Время на шагах (мс): сумма `studyTimeOf` по тем же шагам, что статистика
   * времени; ни у одного шага времени нет — `undefined`, а не 0.
   */
  studyTime(): number | undefined {
    let total: number | undefined;
    for (const step of stepsOf(this.student)) {
      const duration = this.student.studyTimeOf(step.stepId);
      if (duration !== undefined) total = (total ?? 0) + duration;
    }
    return total;
  }

  /**
   * Дни в обучении: дни школы от дня зачисления до дня конца участия
   * (`endedAt`, у живой — `at`) включительно, не меньше 1. Только участник:
   * у заявки и отклонённой — `undefined`. Конец у закрытой записи — выход,
   * а не «сегодня»: иначе ушедший давно числился бы в обучении до сих пор.
   */
  daysInStudy(day: SchoolDay, at: Timestamp): number | undefined {
    if (!this.student.isMember()) return undefined;
    const end = this.student.endedAt() ?? at;
    const from = day.dayNumber(this.student.view().enrolledAt);
    return Math.max(1, day.dayNumber(end) - from + 1);
  }

  /** Медиана минут на шаг (устойчива к выбросам); шагов со временем нет — `null`. */
  medianStepMinutes(): number | null {
    const durations = stepsOf(this.student).flatMap((step) => {
      const duration = this.student.studyTimeOf(step.stepId);
      return duration === undefined ? [] : [duration];
    });
    const medianMs = new DurationSample(durations).median();
    return medianMs === undefined ? null : Math.round(medianMs / MINUTE_MS);
  }

  /**
   * Карточка студента на момент `at`: прогресс модуля и текущего проекта,
   * текущий урок, время по диапазонам, часы с последнего занятия (занятий
   * не было — поля нет); начало счёта дней без занятий и не последнее ли
   * это занятие (К-5а); последний день паузы нынешнего простоя — днём школы
   * `day`. Отставание и дни без занятий — аргумент (считает
   * `StreamMembersDqs.roster`); не задано — `on_track`, 0 часов и 0 дней.
   */
  computeStudentCard(
    at: Timestamp,
    day: SchoolDay,
    lag?: LagInfo,
  ): StudentCard {
    const position = this.stepPosition(this.student.currentStepId());
    const lastStudyAt = this.student.lastStudyAt();
    const idleFrom = this.student.idleSince();
    const pauseInIdle = this.student.pauseInIdle(at);
    return {
      moduleProgress: this.computeProgress(),
      currentProject: position
        ? {
            title: position.projectTitle,
            progress: this.computeProjectLevelProgress(
              position.projectIndex - 1,
            ),
          }
        : undefined,
      currentLesson: position ? { title: position.lessonTitle } : undefined,
      medianTimeMinutes: this.medianStepMinutes(),
      stepTimeBands: this.computeStepTimeBands(),
      hoursSinceLastActivity: lag?.hoursSinceLastActivity ?? 0,
      inactiveDays: lag?.inactiveDays ?? 0,
      lagLevel: lag?.lagLevel ?? 'on_track',
      lagReason: lag?.lagReason,
      ...(lastStudyAt === undefined
        ? {}
        : { hoursSinceLastStudy: (at - lastStudyAt) / HOUR_MS }),
      ...(idleFrom === undefined ? {} : { idleFrom }),
      idleFromStudy: idleFrom !== undefined && idleFrom !== lastStudyAt,
      ...(pauseInIdle === undefined
        ? {}
        : { pauseInIdleLastDay: day.lastDayBefore(pauseInIdle.until) }),
      sessions: this.student.sessionStats(),
    };
  }
}
