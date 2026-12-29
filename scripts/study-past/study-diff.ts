import { isDeepStrictEqual } from 'node:util';
import type { StudyPastCall } from '@o-scl/be-stream';
import { PolisStudy } from './polis-study';
import type { SeenGoal, SeenLesson, SeenStudy } from './study-past.types';

type Expected = {
  readonly goal: SeenGoal;
  readonly lessons: readonly SeenLesson[];
};
type Fields<T> = Readonly<Record<string, (it: T) => unknown>>;

const GOAL: Fields<SeenGoal> = {
  'внешняя цель': (it) => it.goalId,
  имя: (it) => it.name,
  результат: (it) => it.result,
  руководитель: (it) => it.managerId,
  день: (it) => it.day,
  ход: (it) => it.step,
  закрытие: (it) => it.closed,
};
const LESSON: Fields<SeenLesson> = {
  текст: (it) => it.text,
  студент: (it) => it.personId,
  начало: (it) => it.from,
  конец: (it) => it.to,
  исход: (it) => it.outcome,
};
/** В них бывают имена людей: значений отчёт не показывает. */
const HIDDEN = ['имя', 'результат', 'закрытие', 'текст'];

/**
 * Файл против polis. `missing` — чего ещё нет: допишет повтор. `wrong` — есть,
 * но не то: само не исправится.
 *
 * @see ./study-diff.test.ts
 */
export class StudyDiff {
  private readonly expected: readonly Expected[];
  private readonly open: readonly SeenLesson[];
  /** Цели, которые начинает отдельный вызов. */
  private readonly starts: readonly string[];
  private readonly goals: ReadonlyMap<string, SeenGoal>;
  private readonly lessons: ReadonlyMap<string, readonly SeenLesson[]>;

  constructor(
    calls: readonly StudyPastCall[],
    private readonly seen: SeenStudy,
  ) {
    this.expected = calls.flatMap((call) => StudyDiff.goalOf(call));
    this.open = calls.flatMap((call) => StudyDiff.openLesson(call));
    this.starts = calls.flatMap(({ uc, input }) =>
      uc === 'startGoal' ? [input.projectId] : [],
    );
    this.goals = new Map(seen.goals.map((it) => [it.projectId, it]));
    this.lessons = Map.groupBy(seen.lessons, (it) => StudyDiff.idOf(it));
  }

  /** Каких целей, начал и открытых уроков в polis нет — по вызову на строку. */
  missing(): readonly string[] {
    return [
      ...this.expected
        .map(({ goal }) => goal.projectId)
        .filter((id) => !this.goals.has(id)),
      ...this.starts
        .filter((id) => !this.goals.has(id) || this.isUnstarted(id))
        .map((id) => `${id}: не начата`),
      ...this.open
        .filter((it) => !this.lessons.has(StudyDiff.idOf(it)))
        .map(({ key }) => key),
    ];
  }

  wrong(): readonly string[] {
    const present = this.expected.flatMap(({ goal, lessons }) => {
      const { projectId } = goal;
      const seen = this.goals.get(projectId);
      if (seen === undefined) return [];
      // Недописанное начало уже названо в `missing`
      const isLeft = this.isUnstarted(projectId);
      const step = isLeft ? seen.step : goal.step;
      return [{ goal: { ...goal, ...(step && { step }) }, lessons, seen }];
    });
    return [
      ...present.flatMap(({ goal, seen }) =>
        StudyDiff.compared(`цель ${goal.projectId}`, GOAL, goal, seen),
      ),
      ...present.flatMap(({ lessons }) =>
        lessons.flatMap((it) => this.lesson(it) ?? [`урок ${it.key}: нет`]),
      ),
      ...this.open.flatMap((it) => this.lesson(it) ?? []),
      ...this.extra(),
    ];
  }

  private isUnstarted(projectId: string): boolean {
    const step = this.goals.get(projectId)?.step;
    return this.starts.includes(projectId) && step === 'next';
  }

  /** `undefined` — урока в polis нет. */
  private lesson(it: SeenLesson): readonly string[] | undefined {
    const [seen, ...twins] = this.lessons.get(StudyDiff.idOf(it)) ?? [];
    if (seen === undefined) return undefined;
    return [
      ...StudyDiff.compared(`урок ${it.key}`, LESSON, it, seen),
      ...twins.map(() => `урок ${it.key}: записан дважды`),
    ];
  }

  /** Лишнее — только внутри целей переноса: остальное в полисе чужое. */
  private extra(): readonly string[] {
    const own = new Set(this.expected.map(({ goal }) => goal.projectId));
    const keys = new Set(
      [...this.expected.flatMap(({ lessons }) => lessons), ...this.open].map(
        (it) => StudyDiff.idOf(it),
      ),
    );
    return [
      ...this.seen.goals
        .filter(
          ({ projectId, goalId }) =>
            own.has(goalId ?? '') && !own.has(projectId),
        )
        .map(({ projectId }) => `цель ${projectId}: в файле её нет`),
      ...this.seen.lessons
        .filter((it) => own.has(it.goalId) && !keys.has(StudyDiff.idOf(it)))
        .map(({ key }) => `урок ${key}: в файле его нет`),
    ];
  }

  private static compared<T>(
    what: string,
    fields: Fields<T>,
    expected: T,
    seen: T,
  ): readonly string[] {
    return Object.entries(fields).flatMap(([field, of]) => {
      const [want, got] = [of(expected), of(seen)];
      if (isDeepStrictEqual(want, got)) return [];
      const values = HIDDEN.includes(field)
        ? 'другое'
        : `в файле ${want ?? 'нет'}, в polis ${got ?? 'нет'}`;
      return [`${what}: ${field} — ${values}`];
    });
  }

  /** Вернувшийся проходит тот же урок во второй цели: ключа одного мало. */
  private static idOf({ goalId, key }: SeenLesson): string {
    return `${goalId} ${key}`;
  }

  private static goalOf({ uc, input }: StudyPastCall): readonly Expected[] {
    if (uc === 'openAppTask' || uc === 'startGoal') return [];
    const { projectId = '', goalId, name, result, managerId = '' } = input;
    const about = {
      projectId,
      name,
      result,
      managerId,
      ...(goalId && { goalId, step: 'started' }),
    };
    if (uc === 'addGoal') {
      const { happened } = input;
      const goal = { ...about, ...(happened && { day: happened.day }) };
      return [{ goal, lessons: [] }];
    }
    const { day, closed, personId } = input;
    const text = closed?.outcome === 'stopped' ? closed.reason : closed?.words;
    const isDone = goalId && closed?.outcome === 'completed';
    const goal = {
      ...about,
      day,
      ...(isDone && { step: 'done' }),
      ...(closed && {
        closed: {
          outcome: closed.outcome,
          day: closed.day,
          ...(text !== undefined && { words: text }),
        },
      }),
    };
    const lessons = input.lessons.map((it) => ({
      ...it,
      personId,
      goalId: projectId,
    }));
    return [{ goal, lessons }];
  }

  private static openLesson({
    uc,
    input,
  }: StudyPastCall): readonly SeenLesson[] {
    if (uc !== 'openAppTask') return [];
    const { goalId = '', key, text, personIds, since } = input;
    const from = since === undefined ? undefined : PolisStudy.utcDay(since);
    const about = { goalId, key, text, personId: personIds.join() };
    return [{ ...about, ...(from !== undefined && { from }) }];
  }
}
