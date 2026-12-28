import type { StreamPolisIds, StreamPolisStep } from '../stream-polis.types';
import { type Stay, StreamPolisMoves } from '../stream-polis-moves';
import { type StudentAr, StudentArDef } from './student.ar';
import type { StreamParticipant } from './student-record.types';

/** Полис потока, каким его застало действие. */
type Source = {
  readonly ids: Pick<StreamPolisIds, 'polisId' | 'periodId'>;
  /** Кто уже ведёт полис; остальные сначала входят. */
  readonly organizers: ReadonlySet<string>;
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
    const { ids } = this.source;
    const { userId } = student.view();
    const moves = new StreamPolisMoves(ids.polisId, userId);
    const { at, by, action, periodId = '' } = begun;
    switch (action) {
      case 'enroll':
      case 'reenroll': {
        // Только сам: приложение добавило бы его и в закрытый набор
        const stay: Stay = { from: at, came: 'self', periodId };
        return [moves.come(stay, true)];
      }
      case 'approve':
      case 'reinstate': {
        const stay: Stay = { from: at, came: 'accepted', periodId };
        return this.organized(by, moves.come(stay, false, by));
      }
      case 'drop':
      case 'abandon': {
        const last = this.lastStay(student);
        if (last === undefined) return [];
        const gone =
          action === 'drop'
            ? { at, by: 'self' as const }
            : {
                at,
                by: 'platform' as const,
                idleDays: student.inactiveDays(at),
              };
        return [moves.leave(last, gone)];
      }
      case 'advance':
      case 'notAdvance':
      case 'markUnfinished': {
        const text = StudentPolisSteps.outcomeText(action);
        return this.organized(by, moves.outcome(text, by ?? userId));
      }
    }
  }

  /**
   * Записано ли начатое в polis — по его участникам: отказ на повторе говорит
   * лишь о том, что не записал этот вызов.
   */
  isRecorded(
    student: StudentAr,
    participants: readonly StreamParticipant[],
  ): boolean {
    const begun = student.begun();
    const { userId } = student.view();
    const own = participants.find(({ person }) => person.personId === userId);
    if (begun === undefined || own === undefined) return false;
    const period = (id: string | undefined) =>
      own.periods.find(({ periodId }) => periodId === id);
    switch (begun.action) {
      case 'enroll':
      case 'reenroll':
      case 'approve':
      case 'reinstate':
        return period(begun.periodId) !== undefined;
      case 'drop':
      case 'abandon':
        return period(this.lastStay(student)?.periodId)?.gone !== undefined;
      case 'advance':
      case 'notAdvance':
      case 'markUnfinished':
        return (
          own.outcome?.text === StudentPolisSteps.outcomeText(begun.action)
        );
    }
  }

  /** Последнее участие с id периода: своим или посчитанным. */
  private lastStay(student: StudentAr): Stay | undefined {
    const last = student.stays().at(-1);
    if (last === undefined) return undefined;
    const { ids } = this.source;
    const periodId = last.periodId ?? ids.periodId(student.uuid, last);
    return { ...last, periodId };
  }

  /** Итог в polis — подписью статуса, в который ведёт переход. */
  private static outcomeText(
    action: 'advance' | 'notAdvance' | 'markUnfinished',
  ): string {
    const { to } = StudentArDef.transitions[action];
    return StudentArDef.statuses[to].label;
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
