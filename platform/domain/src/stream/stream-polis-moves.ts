import type { Timestamp } from 'dmg-core';
import { LeavingWords } from './leaving-words';
import type { StreamPolisStep } from './stream-polis.types';
import type { StudentStay } from './student/student.state';

/** Период участия в школе и его id в polis. */
export type Stay = StudentStay & { readonly periodId: string };

/** Шаги участия и исхода одного человека: какой операцией и какими словами. */
export class StreamPolisMoves {
  constructor(
    private readonly polisId: string,
    private readonly userId: string,
  ) {}

  /** Приход: в открытый набор — сам, иначе добавляет `mentorId`. */
  come(
    { periodId, came, from }: Stay,
    isEnrollmentOpen: boolean,
    mentorId?: string,
  ): StreamPolisStep {
    const { polisId } = this;
    const happened = { day: this.day(from) };
    if (came === 'self' && isEnrollmentOpen) {
      return {
        name: 'joinPolis',
        by: this.userId,
        input: { polisId, periodId, happened },
      };
    }
    const input = { polisId, personId: this.userId, periodId, happened };
    if (came === 'self') {
      const basis = 'Записался сам, пока шёл набор';
      return { name: 'addParticipant', input: { ...input, basis } };
    }
    return {
      name: 'addParticipant',
      input,
      ...(mentorId && { by: mentorId }),
    };
  }

  /** Уход: сам — от человека, «перестал учиться» — от приложения. */
  leave(
    { periodId }: Stay,
    { at, by, idleDays }: NonNullable<StudentStay['gone']>,
  ): StreamPolisStep {
    const { polisId } = this;
    const happened = { day: this.day(at) };
    const basis = new LeavingWords({ by, idleDays }).text();
    if (by === 'self') {
      return {
        name: 'leaveParticipation',
        by: this.userId,
        input: { polisId, periodId, basis, happened },
      };
    }
    return {
      name: 'endParticipation',
      input: { polisId, personId: this.userId, periodId, basis, happened },
    };
  }

  /** Исход модуля словами школы. */
  outcome(outcome: string, by: string): StreamPolisStep {
    const { polisId, userId: personId } = this;
    return { name: 'setOutcome', by, input: { polisId, personId, outcome } };
  }

  /** День в polis — по UTC. */
  day(at: Timestamp): string {
    return new Date(at).toISOString().slice(0, 10);
  }
}
