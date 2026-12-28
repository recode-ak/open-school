/** Лента хода: занятия и паузы по дням, новые сверху. */
import type {
  Day,
  Lesson,
  ModuleInfo,
  Project,
  StudentRecord,
  StudyPause,
  StudySession,
} from '../../data/mock.types.ts';
import { type PlacedStep, placedSteps } from './facts.ts';
import { dayOf } from './time.ts';

export type FeedItem =
  | {
      readonly kind: 'session';
      readonly at: number;
      readonly session: StudySession;
      readonly steps: readonly PlacedStep[];
      /** Пройдены до конца в этом занятии. */
      readonly lessons: readonly Lesson[];
      readonly projects: readonly Project[];
    }
  | { readonly kind: 'pause'; readonly at: number; readonly pause: StudyPause };

export type Feed = {
  readonly days: readonly { readonly day: Day; readonly items: readonly FeedItem[] }[];
  /** Лента доходит до первого шага; иначе ранние занятия в макет не взяты. */
  readonly fromStart: boolean;
};

export const feedOf = (
  record: StudentRecord,
  module: ModuleInfo,
  timeZone: string,
): Feed => {
  const placed = placedSteps(module);
  const byId = new Map(placed.map((item) => [item.step.id, item]));

  const items: FeedItem[] = [
    ...record.sessions.map((session): FeedItem => {
      const steps = session.completed.flatMap(({ stepId }) => byId.get(stepId) ?? []);
      const lessons = steps
        .filter(({ stepNumber, lesson }) => stepNumber === lesson.steps.length)
        .map(({ lesson }) => lesson);
      const projects = steps
        .filter(({ index, project }) => placed[index + 1]?.project !== project)
        .map(({ project }) => project);
      return {
        kind: 'session',
        at: Date.parse(session.startedAt),
        session,
        steps,
        lessons,
        projects,
      };
    }),
    ...record.pauses.map(
      (pause): FeedItem => ({ kind: 'pause', at: Date.parse(pause.takenAt), pause }),
    ),
  ].toSorted((a, b) => b.at - a.at);

  const first = record.sessions[0]?.completed[0];
  return {
    days: [...Map.groupBy(items, ({ at }) => dayOf(at, timeZone))].map(
      ([day, dayItems]) => ({ day, items: dayItems }),
    ),
    fromStart: first === undefined || first.stepId === placed[0]?.step.id,
  };
};
