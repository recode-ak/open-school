import type { StudyPastCall } from './study-past.types';

/** Цель вызова: её дни и дни уроков, которые кладут вместе с ней. */
type GoalDays = {
  readonly projectId: string;
  readonly outerId: string | undefined;
  readonly day: string;
  readonly closedOn: string | undefined;
  readonly lessons: readonly LessonDays[];
};
/**
 * Урок; идущий конца не имеет и ждёт с выдачи первого шага — у вернувшегося это
 * раньше новой цели, так же его открывает и сама школа.
 */
type LessonDays = {
  readonly key: string;
  readonly from: string;
  readonly to?: string;
};

/**
 * Порядок дней в вызовах переноса. polis его не сверяет, а записанное не
 * исправить, поэтому беспорядок находят до записи.
 *
 * @see ./call-days.test.ts
 */
export class CallDays {
  private readonly goals: ReadonlyMap<string, GoalDays>;

  constructor(
    calls: readonly StudyPastCall[],
    private readonly today: string,
  ) {
    const running = Map.groupBy(
      calls.flatMap((it) => (it.uc === 'openAppTask' ? it.input : [])),
      ({ goalId }) => goalId,
    );
    const goals = calls.flatMap((it) => CallDays.goalOf(it) ?? []);
    this.goals = new Map(
      goals.map((it) => {
        const own = running.get(it.projectId) ?? [];
        const open = own.flatMap(({ key, since }) =>
          since === undefined ? [] : { key, from: CallDays.utcDay(since) },
        );
        return [it.projectId, { ...it, lessons: [...it.lessons, ...open] }];
      }),
    );
  }

  problems(): readonly string[] {
    return [...this.goals.values()].flatMap((goal) =>
      [
        ...CallDays.lessonProblems(goal),
        ...this.outerProblems(goal),
        ...this.ahead(goal).map((it) => `день ещё не наступил — ${it}`),
      ].map((problem) => `${goal.projectId}: ${problem}`),
    );
  }

  private static goalOf(call: StudyPastCall): GoalDays | undefined {
    if (call.uc === 'importGoal') {
      const { projectId, goalId: outerId, day, lessons, closed } = call.input;
      return { projectId, outerId, day, closedOn: closed?.day, lessons };
    }
    if (call.uc !== 'addGoal') return undefined;
    const { projectId = '', goalId: outerId, happened } = call.input;
    const day = happened?.day ?? '';
    return { projectId, outerId, day, closedOn: undefined, lessons: [] };
  }

  private static lessonProblems(goal: GoalDays): readonly string[] {
    const { day, closedOn, lessons } = goal;
    const isLate = (it: string) => closedOn !== undefined && it > closedOn;
    return [
      ...lessons
        .filter(({ from, to }) => to !== undefined && to < from)
        .map(({ key }) => `урок ${key} кончился раньше, чем начался`),
      ...lessons
        .filter(({ from, to }) => to !== undefined && from < day)
        .map(({ key }) => `урок ${key} начат раньше цели`),
      ...(CallDays.daysOf({ ...goal, closedOn: undefined }).some(isLate)
        ? ['закрыта раньше, чем кончилась учёба']
        : []),
    ];
  }

  private outerProblems({
    outerId,
    day,
    closedOn,
  }: GoalDays): readonly string[] {
    const outer = outerId === undefined ? undefined : this.goals.get(outerId);
    if (outer === undefined) return [];
    const isLate =
      closedOn !== undefined &&
      outer.closedOn !== undefined &&
      closedOn > outer.closedOn;
    return [
      ...(day < outer.day ? ['начата раньше внешней цели'] : []),
      ...(isLate ? ['закрыта позже внешней цели'] : []),
    ];
  }

  private ahead(goal: GoalDays): readonly string[] {
    const days = CallDays.daysOf(goal).filter((it) => it > this.today);
    return [...new Set(days)];
  }

  private static daysOf({
    day,
    closedOn,
    lessons,
  }: GoalDays): readonly string[] {
    const own = lessons.flatMap(({ from, to }) => [from, to ?? from]);
    return [day, ...own, ...(closedOn === undefined ? [] : [closedOn])];
  }

  private static utcDay(at: number): string {
    return new Date(at).toISOString().slice(0, 10);
  }
}
