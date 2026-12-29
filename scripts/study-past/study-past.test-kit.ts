import type { StudyPastCall, StudyPastPlan } from '@o-scl/be-stream';
import {
  AddGoalUcDef,
  GetProjectUcDef,
  ImportGoalUcDef,
  ListNestedGoalsUcDef,
  ListProjectsUcDef,
  ListTasksUcDef,
  OpenAppTaskUcDef,
  ProjectErrors,
  StartGoalUcDef,
} from '@o-scl/domain/projects/contract';
import { CoreErrors, type DomainError, err, ok } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import type { CallGoals } from './study-past.types';

// Перенос двух студентов: Анна прошла всё, Борис учится. Имена вымышлены.

export const on = (day: string) => Date.parse(`${day}T10:00:00Z`);
export const SCHOOL = testUuid('полис школы');
export const POLIS = testUuid('полис потока');
export const MENTOR = testUuid('ментор');
export const URL = 'http://polis.test';
const [ANNA, BORIS] = [testUuid('анна'), testUuid('борис')];
export const ANNA_RECORD = testUuid('запись анны');
export const BORIS_RECORD = testUuid('запись бориса');
export const ANNA_GOAL = testUuid('цель анны');
export const ANNA_CARD = testUuid('визитка анны');
export const BORIS_GOAL = testUuid('цель бориса');
export const BORIS_CARD = testUuid('визитка бориса');
export const BORIS_SHOP = testUuid('магазин бориса');

const lesson = (record: string, n: number, from: string, to: string) => ({
  key: `${record}:${testUuid(n)}`,
  text: `Урок ${n}`,
  from,
  to,
  outcome: 'done' as const,
});
const goal = (projectId: string, name: string, personId: string) => ({
  projectId,
  polisId: POLIS,
  name,
  result: 'Готово',
  managerId: MENTOR,
  personId,
  kind: 'study.lesson',
});

export const CALLS: readonly StudyPastCall[] = [
  {
    uc: 'importGoal',
    input: {
      ...goal(ANNA_GOAL, 'Анна — учёба', ANNA),
      day: '2026-06-01',
      lessons: [],
      closed: {
        outcome: 'completed',
        day: '2026-06-03',
        words: 'Программа пройдена',
      },
    },
  },
  {
    uc: 'importGoal',
    input: {
      ...goal(ANNA_CARD, 'Визитка', ANNA),
      goalId: ANNA_GOAL,
      day: '2026-06-01',
      lessons: [
        lesson(ANNA_RECORD, 1, '2026-06-01', '2026-06-02'),
        lesson(ANNA_RECORD, 2, '2026-06-02', '2026-06-03'),
      ],
      closed: { outcome: 'completed', day: '2026-06-03', words: 'Принято' },
    },
  },
  {
    uc: 'importGoal',
    input: {
      ...goal(BORIS_GOAL, 'Борис — учёба', BORIS),
      day: '2026-06-01',
      lessons: [],
    },
  },
  {
    uc: 'importGoal',
    input: {
      ...goal(BORIS_CARD, 'Визитка', BORIS),
      goalId: BORIS_GOAL,
      day: '2026-06-01',
      lessons: [lesson(BORIS_RECORD, 1, '2026-06-01', '2026-06-04')],
      closed: { outcome: 'stopped', day: '2026-06-04', reason: 'Обновили' },
    },
  },
  {
    uc: 'addGoal',
    input: {
      goalId: BORIS_GOAL,
      projectId: BORIS_SHOP,
      name: 'Магазин',
      result: 'Готово',
      managerId: MENTOR,
      happened: { day: '2026-06-04', imported: true },
    },
  },
  { uc: 'startGoal', input: { projectId: BORIS_SHOP } },
  {
    uc: 'openAppTask',
    input: {
      kind: 'study.lesson',
      key: `${BORIS_RECORD}:${testUuid(3)}`,
      text: 'Урок 3',
      refs: {},
      personIds: [BORIS],
      polisId: POLIS,
      goalId: BORIS_SHOP,
      since: on('2026-06-04'),
    },
  },
];

const COUNT = {
  records: 1,
  studentGoals: 1,
  projects: 1,
  completed: 1,
  left: 0,
  ended: 0,
  open: 0,
  begun: 2,
  done: 2,
};
export const PLAN: StudyPastPlan = {
  calls: CALLS,
  links: [
    {
      studentId: ANNA_RECORD,
      version: 5,
      links: {
        goals: [
          {
            goalId: ANNA_GOAL,
            projects: [
              {
                goalId: ANNA_CARD,
                projectId: testUuid('визитка'),
                closed: true,
              },
            ],
            closed: true,
          },
        ],
      },
    },
    {
      studentId: BORIS_RECORD,
      version: 2,
      links: {
        goals: [
          {
            goalId: BORIS_GOAL,
            projects: [
              {
                goalId: BORIS_CARD,
                projectId: testUuid('визитка'),
                closed: true,
              },
              { goalId: BORIS_SHOP, projectId: testUuid('магазин') },
            ],
          },
        ],
        lesson: { lessonId: testUuid(3), since: on('2026-06-04') },
      },
    },
  ],
  numbers: { finished: COUNT, running: { ...COUNT, open: 1 } },
  causes: { voluntary: 1, inactivity: 54, by_mentor: 11 },
  problems: [],
  shifted: [],
  idle: [],
  nameless: [],
};

type Row = {
  projectId: string;
  polisId: string;
  goalId?: string | undefined;
  name: string;
  result: string;
  managerId: string;
  day: string;
  /** Ход вложенной; нет — `next`, а у выполненной `done`. */
  step?: string;
  closed?: {
    outcome: string;
    day: string;
    words?: string | undefined;
    reason?: string | undefined;
  };
};
type Task = {
  goalId: string;
  polisId: string;
  kind: string;
  key: string;
  text: string;
  personId: string;
  since?: number;
  from?: string;
  to?: string;
  outcome?: string;
};
/** Что случилось с вызовом: `lost` — записан, а ответ потерян. */
export type Trouble = 'lost' | 'silent' | DomainError;

const SILENCE = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'projects' });
const past = (day: string | undefined) => day && { day, imported: true };

/** «Проекты» polis в памяти: повторы — как у настоящего. */
export class PolisGoalsFake {
  readonly goals: Row[] = [];
  readonly tasks: Task[] = [];
  /** Записывающие вызовы по порядку. */
  readonly calls: string[] = [];
  /** Беда по номеру записывающего вызова, с единицы. */
  troubles: Record<number, Trouble> = {};

  readonly call: CallGoals = async (uc, input) => {
    const said = input as never;
    const answer = this.read(uc.name, said);
    if (answer !== undefined) return ok(answer) as never;
    const trouble = this.troubles[this.calls.push(uc.name)];
    if (trouble === 'silent') return err(SILENCE) as never;
    if (trouble !== undefined && trouble !== 'lost') {
      return err(trouble) as never;
    }
    const res = this.write(uc.name, said);
    return (trouble === 'lost' ? err(SILENCE) : res) as never;
  };

  private read(name: string, input: { polisId?: string; goalId?: string }) {
    const { polisId, goalId } = input;
    const here = (it: { polisId: string }) => it.polisId === polisId;
    switch (name) {
      case ListProjectsUcDef.name:
        return this.goals
          .filter((it) => here(it) && it.goalId === undefined)
          .map((it) => PolisGoalsFake.summary(it));
      case ListNestedGoalsUcDef.name:
        return this.goals
          .filter((it) => it.goalId !== undefined)
          .filter((it) => (goalId ? it.goalId === goalId : here(it)))
          .map((it) => PolisGoalsFake.nested(it));
      case ListTasksUcDef.name:
        return this.tasks.filter(here).map((it) => PolisGoalsFake.task(it));
      case GetProjectUcDef.name: {
        const { projectId } = input as { projectId?: string };
        const row = this.goals.find((it) => it.projectId === projectId);
        return row && PolisGoalsFake.nested(row);
      }
      default:
        return undefined;
    }
  }

  private write(name: string, input: never) {
    if (name === OpenAppTaskUcDef.name) return this.open(input);
    if (name === StartGoalUcDef.name) return this.start(input);
    const { projectId, goalId } = input as Row;
    const same = this.goals.find((it) => it.projectId === projectId);
    if (name === AddGoalUcDef.name) {
      if (same) return err(ProjectErrors.ID_TAKEN.make({ projectId }));
      const { happened } = input as { happened: { day: string } };
      const row = { ...(input as Row), polisId: POLIS, day: happened.day };
      this.goals.push(row);
      return ok({ projectId });
    }
    if (name !== ImportGoalUcDef.name) throw new Error(`нет в фейке: ${name}`);
    if (same && same.goalId !== goalId)
      return err(ProjectErrors.ID_TAKEN.make({ projectId }));
    if (same) return ok({ projectId, imported: false });
    const { lessons, ...row } = input as Row & { lessons: Task[] };
    const { polisId, kind, personId } = input as Task;
    // Договор v0.21.0: вложенная с уроками, не выполненная, — уже начата
    const isStarted =
      goalId && lessons.length > 0 && row.closed?.outcome !== 'completed';
    this.goals.push({ ...row, ...(isStarted && { step: 'started' }) });
    for (const it of lessons) {
      this.tasks.push({ ...it, goalId: projectId, polisId, kind, personId });
    }
    return ok({ projectId, imported: true });
  }

  private start({ projectId }: Row) {
    const row = this.goals.find((it) => it.projectId === projectId);
    if (!row) return err(ProjectErrors.NOT_FOUND.make({ projectId }));
    const step = (row.step ?? 'next') as 'next' | 'started' | 'submitted';
    if (step !== 'next') {
      return err(ProjectErrors.GOAL_WRONG_STATE.make({ step }));
    }
    row.step = 'started';
    return ok({});
  }

  private open(input: Task & { personIds: string[] }) {
    const isSame = (it: Task) =>
      it.to === undefined && it.kind === input.kind && it.key === input.key;
    const personId = input.personIds[0] ?? '';
    const isNew = !this.tasks.some(isSame);
    if (isNew) this.tasks.push({ ...input, personId });
    const openedFor = isNew ? [personId] : [];
    return ok({ taskId: testUuid('задача'), openedFor });
  }

  private static summary({ projectId, name, managerId, closed }: Row) {
    return {
      projectId,
      name,
      manager: { personId: managerId },
      state: closed?.outcome ?? 'open',
      ...(closed && {
        closed: {
          app: 'open-school',
          at: 1,
          happened: past(closed.day),
          ...(closed.words && { words: { text: closed.words, at: 1 } }),
          ...(closed.reason && { reason: { text: closed.reason, at: 1 } }),
        },
      }),
    };
  }

  private static nested(row: Row) {
    return {
      ...PolisGoalsFake.summary(row),
      goalId: row.goalId,
      result: row.result,
      step: row.step ?? (row.closed?.outcome === 'completed' ? 'done' : 'next'),
      happened: past(row.day),
    };
  }

  private static task(it: Task) {
    return {
      goal: { projectId: it.goalId, name: '' },
      text: it.text,
      state: it.outcome ?? 'open',
      since: 1,
      happened: past(it.from),
      app: {
        name: 'open-school',
        kind: it.kind,
        key: it.key,
        refs: {},
        since: it.since ?? 1,
      },
      people: [{ person: { personId: it.personId }, left: false }],
      ...(it.to && { closed: { at: 1, happened: past(it.to) } }),
    };
  }
}
