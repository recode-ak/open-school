import type { Timestamp } from 'dmg-core';
import type { PriorIdle, PriorNight, PriorSend } from './pause-preview.types';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Полных дней простоя, с которых прежний обход сообщает студенту («Учёба
 * стоит»). Источник — `WARN_AFTER_DAYS` в `student.types.ts` на `v0.28.0`;
 * в новом коде порог другой (3), поэтому здесь своя константа.
 */
export const PRIOR_WARN_AFTER_DAYS = 5;

/**
 * Полных дней простоя, с которых прежний обход сообщает ментору («не
 * занимается»). Источник — `REPORT_AFTER_DAYS` на `v0.28.0`.
 */
export const PRIOR_REPORT_AFTER_DAYS = 7;

/**
 * Шаг цепочки срока прежнего обхода, полных дней: от предупреждения студенту
 * до ментору и от него до записи. Источник — `LAPSE_STEP_DAYS` на `v0.28.0`.
 */
export const PRIOR_LAPSE_STEP_DAYS = 2;

/** Час обхода по UTC. Источник — `INACTIVITY_SWEEP_AT` на `v0.28.0` (19:00). */
export const PRIOR_SWEEP_AT = { hour: 19, minute: 0 } as const;

/**
 * Правило обхода простоя прежнего кода (`v0.28.0`, до «Паузы в учёбе»):
 * что он пришлёт и запишет в первую ночь. Нужно откату: после него записи
 * читает прежний код, и пауза в простое ему неизвестна — дни он считает без
 * вычета пауз. Чистое правило над входом с диска, без чтений и записи;
 * порядок проверок — как в `StudentAr.dueNotices`/`lapseStep`/`lapseOutlook`
 * `v0.28.0` (теперь — `StudentIdleChain`, `student-idle-chain.ts`).
 */
export class PriorSweep {
  private constructor(private readonly idle: PriorIdle) {}

  static of(idle: PriorIdle): PriorSweep {
    return new PriorSweep(idle);
  }

  /** Первый обход не раньше `t`: `PRIOR_SWEEP_AT` по UTC. */
  static sweepAfter(t: Timestamp): Timestamp {
    const day = new Date(t);
    const sweep = Date.UTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      PRIOR_SWEEP_AT.hour,
      PRIOR_SWEEP_AT.minute,
    );
    return sweep >= t ? sweep : sweep + DAY_MS;
  }

  /** Первая ночь прежнего обхода после `at`: когда, сколько дней, что пришлёт и когда запись. */
  firstNight(at: Timestamp): PriorNight {
    const sweepAt = PriorSweep.sweepAfter(at);
    const days = this.daysAt(sweepAt);
    const recordAt = this.recordAt(sweepAt);
    return {
      sweepAt,
      days,
      sends: this.sends(sweepAt, days),
      ...(recordAt === undefined ? {} : { recordAt }),
    };
  }

  /** Полных суток простоя без вычета пауз: от начала простоя, нет — от зачисления. */
  private daysAt(at: Timestamp): number {
    const from = this.idle.since ?? this.idle.enrolledAt;
    return Math.floor((at - from) / DAY_MS);
  }

  /** Отметка обхода о простое: когда сообщено. */
  private noticedAt(kind: string): Timestamp | undefined {
    return this.idle.chain.notices.find((n) => n.kind === kind)?.sentAt;
  }

  /** Предупреждения о записи, пока действительны: простой не меньше срока. */
  private validWarnings(days: number): PriorIdle['chain']['lapseWarnings'] {
    return days >= this.idle.termDays
      ? this.idle.chain.lapseWarnings
      : undefined;
  }

  private sends(at: Timestamp, days: number): PriorSend[] {
    if (!this.idle.goes) return [];
    const warnings = this.validWarnings(days);
    const mentorWarnedAt = warnings?.mentorAt;
    if (
      mentorWarnedAt !== undefined &&
      this.fullDays(mentorWarnedAt, at) >= PRIOR_LAPSE_STEP_DAYS
    ) {
      return ['record'];
    }
    const sends: PriorSend[] = [];
    const goes = days >= PRIOR_WARN_AFTER_DAYS;
    if (goes && this.noticedAt('inactivity_warn_student') === undefined) {
      sends.push('stalled');
    }
    if (goes && days >= PRIOR_REPORT_AFTER_DAYS && this.mentorDue(at)) {
      sends.push('idle');
    }
    const step = this.lapseStep(at, days);
    if (step === 'student') sends.push('lapseWarning');
    if (step === 'mentor') sends.push('lapseReported');
    return sends;
  }

  /** Ментору не сообщено, либо срок «Напомнить позже» вышел, а отметка не новее решения. */
  private mentorDue(at: Timestamp): boolean {
    const mentorAt = this.noticedAt('inactivity_warn_mentor');
    if (mentorAt === undefined) return true;
    const keep = this.idle.chain.mentorKeep;
    return keep?.until !== undefined && keep.until <= at && mentorAt <= keep.at;
  }

  /** Шаг цепочки срока; тихий сброс — ничего. */
  private lapseStep(
    at: Timestamp,
    days: number,
  ): 'student' | 'mentor' | undefined {
    const warnings = this.idle.chain.lapseWarnings;
    if (warnings !== undefined && days < this.idle.termDays) return undefined;
    if (this.idle.since === undefined) return undefined;
    if (warnings === undefined) {
      return days >= this.idle.termDays ? 'student' : undefined;
    }
    const mentorDue =
      warnings.mentorAt === undefined &&
      this.fullDays(warnings.studentAt, at) >= PRIOR_LAPSE_STEP_DAYS;
    return mentorDue ? 'mentor' : undefined;
  }

  /** Запись «перестал учиться», если учёба так и будет стоять; нет простоя или его начала — нет. */
  private recordAt(sweepAt: Timestamp): Timestamp | undefined {
    const { since, goes, termDays } = this.idle;
    if (!goes || since === undefined) return undefined;
    const warnings = this.validWarnings(this.daysAt(sweepAt));
    const step = PRIOR_LAPSE_STEP_DAYS * DAY_MS;
    const warnAt =
      warnings?.studentAt ??
      PriorSweep.sweepAfter(Math.max(sweepAt, since + termDays * DAY_MS));
    const mentorAt = warnings?.mentorAt ?? PriorSweep.sweepAfter(warnAt + step);
    return PriorSweep.sweepAfter(mentorAt + step);
  }

  /** Полных суток от `from` до `at`. */
  private fullDays(from: Timestamp, at: Timestamp): number {
    return Math.floor((at - from) / DAY_MS);
  }
}
