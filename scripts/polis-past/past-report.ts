import type { PastDay } from '@o-scl/be-stream';
import { NUR_UUID } from '../_app';
import type { PastRow } from './polis-past.types';

/** Отчёт переноса: по потоку — дни, люди, помехи; в конце — чьё это станет. */
export class PastReport {
  /** `voices` — у кого в полисе школы голос уже есть. */
  constructor(
    private readonly rows: readonly PastRow[],
    private readonly voices: ReadonlySet<string>,
  ) {}

  lines(): readonly string[] {
    const steps = this.rows.reduce(
      (sum, { plan }) => sum + plan.steps.length,
      0,
    );
    const people = this.rows.reduce(
      (sum, { plan }) => sum + plan.people.length,
      0,
    );
    const newVoices = this.newVoices();
    return [
      ...this.rows.flatMap((row) => this.stream(row)),
      `Всего: потоков ${this.rows.length}, людей ${people}, шагов ${steps}`,
      `Голос в полисе школы получат: ${newVoices.join(', ') || 'никто'}`,
    ];
  }

  private stream({ about, name, plan }: PastRow): readonly string[] {
    const { founded, closed, people, steps, problems } = plan;
    return [
      `${name} · ${about.streamId}`,
      `  заведён ${this.day(founded)}, ${closed ? `закрыт ${this.day(closed)}` : 'не закрывается'}; ведёт ${about.leaderId}, переносит ${NUR_UUID}`,
      ...people.map(
        ({ userId, came, gone, outcome, outcomeDay }) =>
          `  ${userId}: пришёл ${this.day(came)}${gone ? `, ушёл ${this.day(gone)}` : ''}${outcome ? `, ${outcome}${outcomeDay ? ` ${this.day(outcomeDay)}` : ''}` : ''}`,
      ),
      ...problems.map((problem) => `  ПОМЕХА ${problem}`),
      `  людей ${people.length}, шагов ${steps.length}`,
    ];
  }

  /** Закрытие делает членов потока членами школы: руководителя и переносчика. */
  private newVoices(): readonly string[] {
    const closing = this.rows.filter(({ plan }) =>
      plan.steps.some(({ name }) => name === 'completeProject'),
    );
    const all = closing.flatMap(({ about }) => [about.leaderId, NUR_UUID]);
    return [...new Set(all)].filter((it) => !this.voices.has(it));
  }

  private day({ day, approximate }: PastDay): string {
    return approximate ? `~${day}` : day;
  }
}
