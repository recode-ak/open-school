/**
 * Выводимые факты: где человек в программе, что дальше, что с занятием.
 * Чистые функции над данными макета; экраны берут готовое и не пересчитывают.
 */
import type {
  Lesson,
  ModuleInfo,
  Project,
  Step,
  StudentRecord,
  StudyPause,
  StudySession,
} from '../../data/mock.types.ts';
import { MINUTE } from './time.ts';

/**
 * Правила школы: час без действий закрывает занятие, ещё три часа его можно
 * вернуть. Напоминаний два, за двадцать и за десять минут до закрытия; макет
 * показывает второе.
 */
export const IDLE_LIMIT = 60 * MINUTE;
export const RETURN_WINDOW = 180 * MINUTE;
export const REMIND_BEFORE = 10 * MINUTE;

// --- Программа и место в ней ---

/** Шаг вместе с тем, где он стоит. Номера — с единицы. */
export type PlacedStep = {
  readonly step: Step;
  readonly lesson: Lesson;
  readonly project: Project;
  readonly stepNumber: number;
  readonly lessonNumber: number;
  readonly projectNumber: number;
  /** Место в модуле, с нуля. */
  readonly index: number;
};

export const placedSteps = (module: ModuleInfo): readonly PlacedStep[] => {
  const placed: PlacedStep[] = [];
  let lessonNumber = 0;
  module.projects.forEach((project, projectIndex) => {
    for (const lesson of project.lessons) {
      lessonNumber += 1;
      lesson.steps.forEach((step, stepIndex) => {
        placed.push({
          step,
          lesson,
          project,
          stepNumber: stepIndex + 1,
          lessonNumber,
          projectNumber: projectIndex + 1,
          index: placed.length,
        });
      });
    }
  });
  return placed;
};

export type Progress = {
  readonly steps: readonly PlacedStep[];
  /** `null` — программа пройдена. */
  readonly current: PlacedStep | null;
  /** Следующий шаг после текущего; `null` — текущий последний. */
  readonly following: PlacedStep | null;
  readonly stepsDone: number;
  readonly stepsTotal: number;
  readonly lessonsDone: number;
  readonly lessonsTotal: number;
  readonly projectsDone: number;
  readonly projectsTotal: number;
  /** Шагов до конца урока, считая текущий. */
  readonly stepsLeftInLesson: number;
  readonly nextLesson: { readonly lesson: Lesson; readonly project: Project } | null;
  readonly nextProject: Project | null;
};

/** Всё до текущего шага пройдено — отсюда весь счёт. */
export const progressOf = (
  module: ModuleInfo,
  currentStepId: string | null,
): Progress => {
  const placed = placedSteps(module);
  const current =
    currentStepId === null
      ? null
      : (placed.find(({ step }) => step.id === currentStepId) ?? null);
  if (currentStepId !== null && current === null)
    throw new Error(`Шага ${currentStepId} нет в модуле ${module.id}`);

  const lessons = module.projects.flatMap((project) =>
    project.lessons.map((lesson) => ({ lesson, project })),
  );
  const lessonsDone = current ? current.lessonNumber - 1 : lessons.length;
  const projectsDone = current
    ? current.projectNumber - 1
    : module.projects.length;

  return {
    steps: placed,
    current,
    following: current ? (placed[current.index + 1] ?? null) : null,
    stepsDone: current ? current.index : placed.length,
    stepsTotal: placed.length,
    lessonsDone,
    lessonsTotal: lessons.length,
    projectsDone,
    projectsTotal: module.projects.length,
    stepsLeftInLesson: current
      ? current.lesson.steps.length - current.stepNumber + 1
      : 0,
    nextLesson: current ? (lessons[current.lessonNumber] ?? null) : null,
    nextProject: current ? (module.projects[current.projectNumber] ?? null) : null,
  };
};

export type Mark = 'done' | 'current' | 'ahead';

/** Отметка места `position` относительно текущего; `null` — всё пройдено. */
export const markOf = (position: number, current: number | null): Mark =>
  current === null || position < current
    ? 'done'
    : position === current
      ? 'current'
      : 'ahead';

// --- Занятие ---

export const lastSession = (record: StudentRecord): StudySession | null =>
  record.sessions.at(-1) ?? null;

/** Последнее действие в занятии: начало, шаг или возврат. */
export const lastActionAt = (
  session: StudySession,
  resumedAt: number | null,
): number =>
  Math.max(
    Date.parse(session.startedAt),
    ...session.completed.map(({ at }) => Date.parse(at)),
    resumedAt ?? 0,
  );

export type SessionFacts = {
  readonly startedAt: number;
  readonly endedAt: number;
  readonly minutes: number;
  readonly stepsDone: number;
};

/** У закрытого по таймеру `at` — последнее действие: простой не считается. */
export const sessionFacts = (
  session: StudySession,
  now: number,
): SessionFacts => {
  const startedAt = Date.parse(session.startedAt);
  const endedAt = session.closed ? Date.parse(session.closed.at) : now;
  return {
    startedAt,
    endedAt,
    minutes: Math.floor((endedAt - startedAt) / MINUTE),
    stepsDone: session.completed.length,
  };
};

/** Что с учёбой прямо сейчас — от этого зависит главное дело на экране. */
export type Study =
  | {
      readonly kind: 'in-session';
      readonly session: StudySession;
      /** Сколько минут осталось до закрытия по таймеру. */
      readonly minutesLeft: number;
      readonly closingSoon: boolean;
    }
  | {
      readonly kind: 'returnable';
      readonly session: StudySession;
      readonly until: number;
    }
  | { readonly kind: 'finished' }
  | { readonly kind: 'paused'; readonly pause: StudyPause }
  | { readonly kind: 'ready'; readonly last: StudySession | null };

export const studyOf = (
  record: StudentRecord,
  now: number,
  resumedAt: number | null = null,
): Study => {
  const session = lastSession(record);
  if (session && session.closed === null) {
    const left = lastActionAt(session, resumedAt) + IDLE_LIMIT - now;
    return {
      kind: 'in-session',
      session,
      minutesLeft: Math.max(0, Math.ceil(left / MINUTE)),
      closingSoon: left <= REMIND_BEFORE,
    };
  }
  if (record.currentStepId === null) return { kind: 'finished' };
  if (session?.closed?.by === 'timer') {
    const until = Date.parse(session.closed.returnUntil);
    if (now < until) return { kind: 'returnable', session, until };
  }
  const pause = record.pauses.find(({ ended }) => ended === null);
  if (pause) return { kind: 'paused', pause };
  return { kind: 'ready', last: session };
};
