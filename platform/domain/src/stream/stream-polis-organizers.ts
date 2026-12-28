import type { StreamPolisStep } from './stream-polis.types';

/** Кто ведёт полис потока: остальные перед своим шагом в него входят. */
export class StreamPolisOrganizers {
  constructor(
    private readonly polisId: string,
    private readonly organizers: ReadonlySet<string>,
  ) {}

  /** Шаг от имени `by` — и вход перед ним, если он ещё не организатор. */
  steps(by: string, step: StreamPolisStep): readonly StreamPolisStep[] {
    if (this.organizers.has(by)) return [step];
    const { polisId } = this;
    const basis = 'Ведёт поток вместе с ментором';
    return [{ name: 'enterPolis', by, input: { polisId, basis } }, step];
  }
}
