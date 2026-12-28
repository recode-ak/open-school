/** Задачи и решения по ним. Решение даёт новое состояние школы. */
import type {
  Day,
  EnrollmentRequest,
  ModuleOutcome,
  Moment,
  StudentRecord,
  Task,
} from '../../data/mock.types.ts';
import { outcomeTitles } from './stream.ts';
import { addDays, dayOf, dayTitle } from './time.ts';

export type World = {
  readonly records: readonly StudentRecord[];
  readonly requests: readonly EnrollmentRequest[];
  readonly tasks: readonly Task[];
  /** «Напомнить позже» по записи: день или `null` — не напоминать. */
  readonly reminders: Readonly<Record<string, Day | null>>;
  /** Отказ в просьбе вернуться — по записи: причину читает ушедший. */
  readonly refusals: Readonly<Record<string, Refusal>>;
};

export type Refusal = { readonly at: Moment; readonly reason: string };

export type Decision =
  | { readonly kind: 'accept' }
  | { readonly kind: 'decline'; readonly reason: string }
  | { readonly kind: 'outcome'; readonly outcome: ModuleOutcome }
  | { readonly kind: 'remind'; readonly days: 7 | 14 | null };

export type DecisionTerms = {
  readonly now: number;
  readonly timeZone: string;
  /** Кто решает. */
  readonly byId: string;
  /** С чего начнёт принятый по заявке. */
  readonly firstStepId: string;
};

/** Свои задачи, давние первыми. */
export const tasksOf = (tasks: readonly Task[], personId: string): readonly Task[] =>
  tasks
    .filter(({ assigneeId }) => assigneeId === personId)
    .toSorted((a, b) => Date.parse(a.openedAt) - Date.parse(b.openedAt));

export const reminderDay = (days: number, terms: Pick<DecisionTerms, 'now' | 'timeZone'>): Day =>
  addDays(dayOf(terms.now, terms.timeZone), days);

const reasonOf = (decision: { readonly reason: string }): string => {
  const reason = decision.reason.trim();
  if (!reason) throw new Error('Отказ без причины');
  return reason;
};

export const decide = (
  world: World,
  taskId: string,
  decision: Decision,
  terms: DecisionTerms,
): World => {
  const task = world.tasks.find(({ id }) => id === taskId);
  if (!task) throw new Error(`Нет задачи ${taskId}`);
  const at = new Date(terms.now).toISOString();
  const rest: World = {
    ...world,
    tasks: world.tasks.filter((candidate) => candidate !== task),
  };
  const changeRecord = (id: string, part: Partial<StudentRecord>): World => ({
    ...rest,
    records: world.records.map((record) =>
      record.id === id ? { ...record, ...part } : record,
    ),
  });

  if (task.kind === 'outcome-due' && decision.kind === 'outcome')
    return changeRecord(task.recordId, {
      status: decision.outcome,
      standing: null,
      outcome: { at, byId: terms.byId, nextPreference: null },
    });

  if (task.kind === 'student-idle' && decision.kind === 'remind')
    return {
      ...rest,
      reminders: {
        ...world.reminders,
        [task.recordId]: decision.days === null ? null : reminderDay(decision.days, terms),
      },
    };

  if (task.kind === 'return-request') {
    if (decision.kind === 'accept')
      return changeRecord(task.recordId, {
        status: 'active',
        standing: 'on_track',
        left: null,
      });
    if (decision.kind === 'decline') {
      const refusal: Refusal = { at, reason: reasonOf(decision) };
      return { ...rest, refusals: { ...world.refusals, [task.recordId]: refusal } };
    }
  }

  if (task.kind === 'enrollment-request') {
    const request = world.requests.find(({ id }) => id === task.requestId);
    if (!request) throw new Error(`Нет заявки ${task.requestId}`);
    if (decision.kind === 'accept')
      return {
        ...rest,
        requests: world.requests.filter((candidate) => candidate !== request),
        records: [
          ...world.records,
          {
            id: request.id,
            personId: request.personId,
            streamId: request.streamId,
            status: 'active',
            enrolledAt: at,
            standing: 'on_track',
            lastStudiedAt: null,
            currentStepId: terms.firstStepId,
            sessions: [],
            pauses: [],
            idle: null,
            left: null,
            outcome: null,
          },
        ],
      };
    if (decision.kind === 'decline') {
      const reason = reasonOf(decision);
      return {
        ...rest,
        requests: world.requests.map((candidate) =>
          candidate === request
            ? { ...request, state: { status: 'declined', at, reason } }
            : candidate,
        ),
      };
    }
  }

  throw new Error(`Решение ${decision.kind} не для задачи ${task.kind}`);
};

/** Что решено — после имени: «Санжар: итог „Пройден“». */
export const decidedText = (
  task: Task,
  decision: Decision,
  terms: Pick<DecisionTerms, 'now' | 'timeZone'>,
): string => {
  switch (decision.kind) {
    case 'outcome':
      return `итог «${outcomeTitles[decision.outcome]}»`;
    case 'remind':
      return decision.days === null
        ? 'без напоминаний'
        : `напомним ${dayTitle(reminderDay(decision.days, terms))}`;
    case 'accept':
      return task.kind === 'return-request' ? 'снова в потоке' : 'заявка принята';
    case 'decline':
      return task.kind === 'return-request' ? 'просьба отклонена' : 'заявка отклонена';
  }
};
