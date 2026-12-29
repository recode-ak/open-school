import type { StreamAr, StudentAr } from '@o-scl/domain/stream';
import type { AbandonCause } from '@o-scl/domain/stream/contract';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { FreeNames } from './free-names';
import { PastStudy } from './past-study';
import type {
  PastProject,
  PastStudentGoal,
  StudyPastCall,
  StudyPastCauses,
  StudyPastCount,
  StudyPastNumbers,
  StudyPastPlan,
  StudyPastSource,
} from './study-past.types';

const KIND = 'study.lesson';

type ImportCall = Extract<StudyPastCall, { uc: 'importGoal' }>;
type PastTree = ReturnType<PastStudy['tree']> & {
  readonly student: StudentAr;
  readonly stream: StreamAr;
};

/**
 * Перенос учёбы в polis: вызовы по порядку, ссылки для записей школы и всё,
 * что мешает. Записанное исправить нельзя, поэтому любая странность — помеха,
 * а не догадка.
 *
 * @see ./study-past.test.ts
 */
export class StudyPast {
  private readonly trees: readonly PastTree[];

  constructor(private readonly source: StudyPastSource) {
    this.trees = this.streams().flatMap((stream) => this.treesOf(stream));
  }

  plan(): StudyPastPlan {
    const names = new Map<string, FreeNames>();
    const goals = this.trees.flatMap((tree) =>
      tree.goals.flatMap((goal) => this.goalCalls(goal, names)),
    );
    const lessons = this.trees.flatMap(({ goals: own }) =>
      own.flatMap((goal) => StudyPast.openLessons(goal)),
    );
    const calls = [...goals, ...lessons];
    const known = new Set(this.source.streams.map(({ uuid }) => uuid));
    const lost = this.source.students.filter(
      (it) => !known.has(it.view().streamId),
    );
    return {
      calls,
      links: this.trees.flatMap(({ links }) => links ?? []),
      numbers: this.numbers(),
      causes: this.causes(),
      problems: [
        ...lost.map(({ uuid }) => `${uuid}: потока записи нет`),
        ...this.trees.flatMap(({ problems }) => problems),
        ...this.trees.flatMap((tree) => StudyPast.empty(tree)),
        ...this.callProblems(calls),
      ],
      shifted: this.idsOf(({ isShifted }) => isShifted),
      idle: this.idsOf(
        ({ student, problems }) =>
          !student.isInProgress() &&
          !student.isRequested() &&
          student.hasNoSteps() &&
          problems.length === 0,
      ),
      nameless: this.idsOf(
        ({ goals: own, student }) =>
          own.length > 0 && !this.source.names.get(student.view().userId),
      ),
    };
  }

  /** Завершённые, затем идущие; внутри — по дню старта. */
  private streams(): readonly StreamAr[] {
    return this.source.streams.toSorted(
      (a, b) =>
        Number(a.isRunning()) - Number(b.isRunning()) ||
        a.view().startDate - b.view().startDate ||
        a.uuid.localeCompare(b.uuid),
    );
  }

  /** Записи потока — по дню зачисления: первым имя без номера. */
  private treesOf(stream: StreamAr): readonly PastTree[] {
    const { schoolPolisId, names } = this.source;
    const ids = new DerivedPolisIds(schoolPolisId, stream.uuid);
    const people = new Map(
      this.source.participants
        .get(stream.uuid)
        ?.map((it) => [it.person.personId, it]),
    );
    return this.source.students
      .filter((it) => it.belongsToStream(stream.uuid))
      .toSorted(
        (a, b) =>
          a.view().enrolledAt - b.view().enrolledAt ||
          a.uuid.localeCompare(b.uuid),
      )
      .map((student) => {
        const participant = people.get(student.view().userId);
        const about = { stream, student, ids, names, participant };
        return { ...new PastStudy(about).tree(), student, stream };
      });
  }

  private goalCalls(
    goal: PastStudentGoal,
    names: Map<string, FreeNames>,
  ): readonly StudyPastCall[] {
    const { polisId } = goal;
    const top =
      names.get(polisId) ?? new FreeNames(this.source.taken.get(polisId));
    names.set(polisId, top);
    const inner = new FreeNames();
    const day = StudyPast.first(goal.projects.map((it) => StudyPast.dayOf(it)));
    const input = {
      ...goal.goal,
      polisId,
      name: top.take(goal.goal.name),
      personId: goal.personId,
      day,
      kind: KIND,
      lessons: [],
      ...(goal.closed && { closed: goal.closed }),
    };
    return [
      { uc: 'importGoal', input },
      ...goal.projects.flatMap((it) => StudyPast.projectCalls(goal, it, inner)),
    ];
  }

  /**
   * Есть пройденные уроки — цель кладут вместе с ними, и polis считает её
   * начатой с её дня; нет — заводят открытой и начинают сами.
   */
  private static projectCalls(
    outer: PastStudentGoal,
    project: PastProject,
    names: FreeNames,
  ): readonly StudyPastCall[] {
    const goalId = outer.goal.projectId;
    const { closed } = project;
    const own = { ...project.goal, name: names.take(project.goal.name) };
    const day = StudyPast.dayOf(project);
    const lessons = project.lessons.flatMap(({ row, from, to, outcome }) =>
      to === undefined || outcome === undefined
        ? []
        : [{ key: row.key, text: row.text, from, to, outcome }],
    );
    if (closed === undefined && lessons.length === 0) {
      const happened = { day, imported: true as const };
      const { projectId } = own;
      return [
        { uc: 'addGoal', input: { ...own, goalId, happened } },
        { uc: 'startGoal', input: { projectId } },
      ];
    }
    const { polisId, personId } = outer;
    const place = { ...own, polisId, goalId, personId, day, kind: KIND };
    const input = { ...place, lessons, ...(closed && { closed }) };
    return [{ uc: 'importGoal', input }];
  }

  private static openLessons(goal: PastStudentGoal): readonly StudyPastCall[] {
    return goal.projects.flatMap(({ lessons }) =>
      lessons
        .filter(({ to }) => to === undefined)
        .map(({ row }) => ({ uc: 'openAppTask' as const, input: row })),
    );
  }

  /**
   * Проект без единого урока, а закрытый — без законченного polis примет, но
   * покажет не начатым. Это всегда ошибка расчёта.
   */
  private static empty({ goals }: PastTree): readonly string[] {
    return goals.flatMap(({ projects }) =>
      projects
        .filter(({ lessons, closed }) =>
          lessons.every(({ to }) => closed !== undefined && to === undefined),
        )
        .map(({ goal }) => `${goal.projectId}: проект без уроков`),
    );
  }

  private callProblems(calls: readonly StudyPastCall[]): readonly string[] {
    const imports = calls.filter((it) => it.uc === 'importGoal');
    const ids = calls.flatMap((it) =>
      it.uc === 'importGoal' || it.uc === 'addGoal'
        ? (it.input.projectId ?? [])
        : [],
    );
    // Вернувшийся открывает тот же урок во второй цели — ключ тот же законно
    const keys = this.trees.flatMap(({ goals }) =>
      goals.flatMap(({ projects }) => [
        ...new Set(projects.flatMap((it) => it.lessons.map((l) => l.row.key))),
      ]),
    );
    const owners = new Map(
      this.trees.map(({ student, goals }) => [student.uuid, goals.length]),
    );
    const isTwice = (key: string) => {
      const times = keys.filter((it) => it === key).length;
      return times > (owners.get(key.split(':')[0] ?? '') ?? 1);
    };
    return [
      ...StudyPast.repeated(ids).map((id) => `${id}: id повторён`),
      ...[...new Set(keys)]
        .filter(isTwice)
        .map((key) => `${key}: ключ урока повторён`),
      ...imports.flatMap((it) => this.dayProblems(it)),
    ];
  }

  private dayProblems({ input }: ImportCall): readonly string[] {
    const { projectId, day, lessons, closed } = input;
    const days = [
      day,
      ...lessons.flatMap(({ from, to }) => [from, to]),
      ...(closed ? [closed.day] : []),
    ];
    const ahead = days.filter((it) => it > this.source.today);
    return [
      ...lessons
        .filter(({ from, to }) => to < from)
        .map(
          ({ key }) => `${projectId}: урок ${key} кончился раньше, чем начался`,
        ),
      ...(closed && days.some((it) => it > closed.day)
        ? [`${projectId}: закрыта раньше, чем кончилась учёба`]
        : []),
      ...[...new Set(ahead)].map(
        (it) => `${projectId}: день ещё не наступил — ${it}`,
      ),
    ];
  }

  private idsOf(isWanted: (tree: PastTree) => boolean): readonly string[] {
    return this.trees.filter(isWanted).map(({ student }) => student.uuid);
  }

  private causes(): StudyPastCauses {
    const all = this.trees.flatMap(({ causes }) => causes);
    const count = (cause: AbandonCause) =>
      all.filter((it) => it === cause).length;
    return {
      voluntary: count('voluntary'),
      inactivity: count('inactivity'),
      by_mentor: count('by_mentor'),
    };
  }

  private numbers(): StudyPastNumbers {
    const isRunning = ({ stream }: PastTree) => stream.isRunning();
    return {
      finished: StudyPast.count(this.trees.filter((it) => !isRunning(it))),
      running: StudyPast.count(this.trees.filter(isRunning)),
    };
  }

  private static count(trees: readonly PastTree[]): StudyPastCount {
    const projects = trees.flatMap(({ goals, student }) =>
      goals.flatMap((goal) =>
        goal.projects.map((it) => ({
          ...it,
          hasOutcome: student.outcome() !== undefined,
        })),
      ),
    );
    const lessons = projects.flatMap((it) => it.lessons);
    const stopped = projects.filter((it) => it.closed?.outcome === 'stopped');
    return {
      records: trees.length,
      studentGoals: trees.reduce((sum, { goals }) => sum + goals.length, 0),
      projects: projects.length,
      completed: projects.filter((it) => it.closed?.outcome === 'completed')
        .length,
      left: stopped.filter(({ hasOutcome }) => !hasOutcome).length,
      ended: stopped.filter(({ hasOutcome }) => hasOutcome).length,
      open: projects.filter(({ closed }) => closed === undefined).length,
      begun: lessons.length,
      done: lessons.filter(({ outcome }) => outcome === 'done').length,
    };
  }

  private static dayOf({ lessons }: PastProject): string {
    return StudyPast.first(lessons.map(({ from }) => from));
  }

  private static first(days: readonly string[]): string {
    return days.toSorted().at(0) ?? '';
  }

  private static repeated(items: readonly string[]): readonly string[] {
    const twice = items.filter((it, i) => items.indexOf(it) !== i);
    return [...new Set(twice)];
  }
}
