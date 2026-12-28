import type { StreamPolisIds, StreamPolisStep } from '../stream-polis.types';
import { type Stay, StreamPolisMoves } from '../stream-polis-moves';
import { type StudentAr, StudentArDef } from './student.ar';

/** Полис потока, каким его застало действие. */
type Source = {
  readonly ids: Pick<StreamPolisIds, 'polisId' | 'periodId'>;
  /** Кто уже ведёт полис; остальные сначала входят. */
  readonly organizers: ReadonlySet<string>;
  readonly isEnrollmentOpen: boolean;
};

/**
 * Начатое действие студента (`StudentAr.begun`) — шагами polis. Последний шаг —
 * решающий: записан он — действие состоялось. Моменты, id и автор — из
 * «начатого», поэтому повтор даёт те же шаги.
 *
 * @see ./student-polis-steps.test.ts
 */
export class StudentPolisSteps {
  constructor(private readonly source: Source) {}

  of(student: StudentAr): readonly StreamPolisStep[] {
    const begun = student.begun();
    if (begun === undefined) return [];
    const { ids, isEnrollmentOpen } = this.source;
    const { userId, uuid } = student.view();
    const moves = new StreamPolisMoves(ids.polisId, userId);
    const { at, by, action, periodId = '' } = begun;
    switch (action) {
      case 'enroll':
      case 'reenroll': {
        const stay: Stay = { from: at, came: 'self', periodId };
        return [moves.come(stay, isEnrollmentOpen)];
      }
      case 'approve':
      case 'reinstate': {
        const stay: Stay = { from: at, came: 'accepted', periodId };
        return this.organized(by, moves.come(stay, isEnrollmentOpen, by));
      }
      case 'drop':
      case 'abandon': {
        const last = student.stays().at(-1);
        if (last === undefined) return [];
        const id = last.periodId ?? ids.periodId(uuid, last);
        const gone =
          action === 'drop'
            ? { at, by: 'self' as const }
            : {
                at,
                by: 'platform' as const,
                idleDays: student.inactiveDays(at),
              };
        return [moves.leave({ ...last, periodId: id }, gone)];
      }
      case 'advance':
      case 'notAdvance':
      case 'markUnfinished': {
        const { to } = StudentArDef.transitions[action];
        const { label } = StudentArDef.statuses[to];
        return this.organized(by, moves.outcome(label, by ?? userId));
      }
    }
  }

  /** Шаг организатора; ещё не организатор — сначала входит. */
  private organized(
    by: string | undefined,
    step: StreamPolisStep,
  ): readonly StreamPolisStep[] {
    const { organizers, ids } = this.source;
    if (by === undefined || organizers.has(by)) return [step];
    const basis = 'Ведёт поток вместе с ментором';
    return [
      { name: 'enterPolis', by, input: { polisId: ids.polisId, basis } },
      step,
    ];
  }
}
