import type {
  Id,
  ModuleInfo,
  Moment,
  SessionClosing,
  StudySession,
} from './mock.types';
import type { SessionPlan } from './study-log.types';

const MINUTE_MS = 60_000;
const SCHOOL_OFFSET = '+05:00';
const SCHOOL_OFFSET_MS = 5 * 60 * MINUTE_MS;
/** Час до автозакрытия и три часа на возврат: `student.types.ts` школы. */
const RETURN_WINDOW_MINUTES = 60 + 180;

/**
 * Журнал занятий по программе модуля. Раскладывает подряд идущие шаги по
 * занятиям так, чтобы последний пройденный стоял прямо перед текущим: руками
 * сотню ключей и моментов без ошибки не написать.
 */
export class StudyLog {
  private readonly stepIds: readonly Id[];

  constructor(module: ModuleInfo) {
    this.stepIds = module.projects.flatMap((project) =>
      project.lessons.flatMap((lesson) => lesson.steps.map((step) => step.id)),
    );
  }

  /** Занятия до шага `currentStepId`; `null` — до конца программы. */
  before(
    currentStepId: Id | null,
    key: string,
    plans: readonly SessionPlan[],
  ): readonly StudySession[] {
    const end =
      currentStepId === null
        ? this.stepIds.length
        : this.stepIds.indexOf(currentStepId);
    const total = plans.reduce((sum, plan) => sum + plan.minutes.length, 0);
    if (end < total) throw new Error(`${key}: шагов меньше, чем в занятиях`);
    let next = end - total;
    return plans.map((plan, index) => {
      const from = next;
      next += plan.minutes.length;
      return this.session(`${key}-${index + 1}`, plan, from);
    });
  }

  private session(id: Id, plan: SessionPlan, from: number): StudySession {
    const startedAt = `${plan.start}:00${SCHOOL_OFFSET}`;
    let last = startedAt;
    const completed = this.stepIds
      .slice(from, from + plan.minutes.length)
      .map((stepId, i) => {
        last = StudyLog.after(last, plan.minutes[i] ?? 0);
        return { stepId, at: last };
      });
    return {
      id,
      startedAt,
      closed: StudyLog.closing(plan.end, last),
      completed,
    };
  }

  /** Закрытое по таймеру кончается последним действием, как в домене школы. */
  private static closing(
    end: SessionPlan['end'],
    last: Moment,
  ): SessionClosing | null {
    if (end === 'open') return null;
    if (end === 'program_end') return { by: end, at: last };
    if (end === 'timer') {
      const returnUntil = StudyLog.after(last, RETURN_WINDOW_MINUTES);
      return { by: end, at: last, returnUntil };
    }
    return { by: 'self', at: StudyLog.after(last, end) };
  }

  private static after(moment: Moment, minutes: number): Moment {
    const local = Date.parse(moment) + minutes * MINUTE_MS + SCHOOL_OFFSET_MS;
    return `${new Date(local).toISOString().slice(0, 19)}${SCHOOL_OFFSET}`;
  }
}
