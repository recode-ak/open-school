/**
 * Дорога модуля: проекты — участки, уроки — остановки. В конце каждого проекта
 * дорога поворачивает, поэтому длина участка честная: урок везде одной длины.
 */
import type {
  Day,
  Lesson,
  ModuleInfo,
  Project,
  StudentRecord,
  StudySession,
} from '../../data/mock.types.ts';
import { placedSteps } from '../shared/facts.ts';
import { dayOf } from '../shared/time.ts';

/** Урок на дороге; `x` — в уроках от левого края. */
export type Stop = {
  readonly lesson: Lesson;
  /** Место в модуле, с нуля. */
  readonly index: number;
  /** Номер в проекте, с единицы. */
  readonly number: number;
  readonly x: number;
};

export type Stretch = {
  readonly project: Project;
  readonly number: number;
  /** Где участок начинается и кончается, в уроках от левого края. */
  readonly from: number;
  readonly to: number;
  /** 1 — слева направо, -1 — справа налево. */
  readonly dir: 1 | -1;
  readonly stops: readonly Stop[];
};

export type RoadPlan = {
  /** Ширина дороги в уроках. */
  readonly slots: number;
  readonly stretches: readonly Stretch[];
};

export const roadOf = (projects: readonly Project[]): RoadPlan => {
  const ends: number[] = [0];
  projects.forEach(({ lessons }, index) => {
    ends.push((ends[index] ?? 0) + (index % 2 === 0 ? lessons.length : -lessons.length));
  });
  const shift = -Math.min(...ends);
  let index = 0;
  const stretches = projects.map((project, order): Stretch => {
    const from = (ends[order] ?? 0) + shift;
    const dir = order % 2 === 0 ? 1 : -1;
    return {
      project,
      number: order + 1,
      from,
      to: (ends[order + 1] ?? 0) + shift,
      dir,
      stops: project.lessons.map((lesson, at) => ({
        lesson,
        index: index++,
        number: at + 1,
        x: from + dir * (at + 0.5),
      })),
    };
  });
  return { slots: Math.max(...ends) + shift, stretches };
};

export type LessonPlace = {
  readonly lesson: Lesson;
  readonly project: Project;
  readonly projectNumber: number;
  readonly lessonInProject: number;
  /** Место урока в модуле, с нуля. */
  readonly index: number;
  readonly next: { readonly lesson: Lesson; readonly project: Project } | null;
};

/** Урок, в котором стоит шаг. */
export const lessonPlace = (module: ModuleInfo, stepId: string | null): LessonPlace | null => {
  const all = module.projects.flatMap((project, projectIndex) =>
    project.lessons.map((lesson, lessonIndex) => ({
      lesson,
      project,
      projectNumber: projectIndex + 1,
      lessonInProject: lessonIndex + 1,
    })),
  );
  const index = all.findIndex(({ lesson }) => lesson.steps.some(({ id }) => id === stepId));
  const found = all[index];
  if (!found) return null;
  const next = all[index + 1];
  return {
    ...found,
    index,
    next: next ? { lesson: next.lesson, project: next.project } : null,
  };
};

export type DayAtStop = { readonly day: Day; readonly session: StudySession };

/** Дни занятий на дороге: место урока → последнее занятие, которое там кончилось. */
export const dayMarks = (
  record: StudentRecord,
  module: ModuleInfo,
  timeZone: string,
): ReadonlyMap<number, DayAtStop> => {
  const lessonOf = new Map(
    placedSteps(module).map(({ step, lessonNumber }) => [step.id, lessonNumber - 1]),
  );
  const marks = new Map<number, DayAtStop>();
  for (const session of record.sessions) {
    const at = lessonOf.get(session.completed.at(-1)?.stepId ?? '');
    if (at === undefined) continue;
    marks.set(at, { day: dayOf(Date.parse(session.startedAt), timeZone), session });
  }
  return marks;
};
