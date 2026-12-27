import type { Timestamp } from 'dmg-core';
import type {
  StreamPolisGap,
  StreamPolisIds,
  StreamPolisNow,
  StreamPolisStep,
} from './stream-polis.types';
import { type StudentAr, StudentArDef } from './student/student.ar';
import type { StudentStay } from './student/student.state';

type Participant = StreamPolisNow['participants'][number];

/** Один и тот же человек в школе и в polis. */
type Source = {
  readonly userId: string;
  readonly ids: StreamPolisIds;
  /** Его записи в этом потоке; нет ни одной — школа его в потоке не знает. */
  readonly records: readonly StudentAr[];
  readonly participant: Participant | undefined;
  /** Член полиса: участником его уже не завести. */
  readonly isMember: boolean;
};

/** Период участия в школе и его id в polis. */
type Stay = StudentStay & { readonly periodId: string };

/** Приход или уход с моментом, по которому выстраиваются шаги всех людей. */
type Move = { readonly at: Timestamp; readonly step: StreamPolisStep };

type Participation = {
  readonly moves: readonly Move[];
  readonly gaps: readonly StreamPolisGap[];
};

const DAYS = new Intl.PluralRules('ru');
const DAY_WORDS: Partial<Record<Intl.LDMLPluralRule, string>> = {
  one: 'день',
  few: 'дня',
};

/**
 * Участие и исход одного человека: что из школы досылать в polis. Сравниваются
 * периоды всех его записей в потоке — по id, дни и причины не сверяются.
 */
export class StreamPolisPerson {
  readonly userId: string;
  private readonly stays: readonly Stay[];

  constructor(private readonly source: Source) {
    this.userId = source.userId;
    this.stays = source.records
      .flatMap((record) =>
        record.stays().map((stay) => ({
          ...stay,
          periodId: source.ids.periodId(record.uuid, stay),
        })),
      )
      .sort((a, b) => a.from - b.from);
  }

  /** Недостающие приходы и уходы; возвращает и принимает `mentorId`. */
  participation(isEnrollmentOpen: boolean, mentorId: string): Participation {
    if (this.source.records.length === 0) {
      return { moves: [], gaps: [this.gap('foreign_participant')] };
    }
    const kinds = new Set<StreamPolisGap['kind']>();
    const moves: Move[] = [];
    const periods = this.source.participant?.periods ?? [];
    const known = new Map(periods.map((period) => [period.periodId, period]));
    const own = new Set(this.stays.map(({ periodId }) => periodId));
    const foreign = periods.filter(({ periodId }) => !own.has(periodId));
    if (foreign.length > 0) kinds.add('foreign_period');
    const isTaken = foreign.some(({ gone }) => gone === undefined);
    const lastGone = periods
      .map(({ gone }) => gone && (gone.happened?.day ?? this.day(gone.at)))
      .reduce((last = '', day = '') => (day > last ? day : last), '');

    for (const stay of this.stays) {
      const period = known.get(stay.periodId);
      if (period === undefined) {
        if (stay.came === 'unknown') {
          if (foreign.length === 0) kinds.add('past_period');
          continue;
        }
        if (this.source.isMember) {
          kinds.add('became_member');
          continue;
        }
        // Идёт чужой период: второй рядом polis не откроет.
        if (isTaken) continue;
        // Прошлое ещё не внесено: после нового периода polis его не примет.
        if (kinds.has('past_period')) continue;
        // В polis участие закончили позже этого прихода: пересечения он не примет.
        if (lastGone !== undefined && this.day(stay.from) < lastGone) {
          kinds.add('gone_in_polis');
          continue;
        }
        const step = this.come(stay, isEnrollmentOpen, mentorId);
        moves.push({ at: stay.from, step });
      }
      if (stay.gone !== undefined && period?.gone === undefined) {
        moves.push({ at: stay.gone.at, step: this.leave(stay, stay.gone) });
      }
      if (stay.gone === undefined && period?.gone !== undefined) {
        const isAccepted = period.gone.how === 'accepted';
        kinds.add(isAccepted ? 'became_member' : 'gone_in_polis');
      }
    }
    return { moves, gaps: [...kinds].map((kind) => this.gap(kind)) };
  }

  /**
   * Исход, если в polis он другой. `isJoining` — участником человека делают
   * предыдущие шаги: кто не был участником, тому polis исхода не поставит.
   */
  outcome(isJoining: boolean): {
    readonly step?: StreamPolisStep;
    readonly gap?: StreamPolisGap;
  } {
    const { records, participant, ids } = this.source;
    if (records.length === 0) return {};
    if (participant === undefined && !isJoining) return {};
    const mine = this.lastRecord()?.outcome();
    const text = participant?.outcome?.text;
    if (mine === undefined) {
      return text === undefined ? {} : { gap: this.gap('foreign_outcome') };
    }
    const { label } = StudentArDef.statuses[mine.outcome];
    if (label === text) return {};
    if (mine.by === undefined) return { gap: this.gap('past_outcome') };
    return {
      step: {
        name: 'setOutcome',
        by: mine.by,
        input: { polisId: ids.polisId, personId: this.userId, outcome: label },
      },
    };
  }

  private come(
    { periodId, came, from }: Stay,
    isEnrollmentOpen: boolean,
    mentorId: string,
  ): StreamPolisStep {
    const { polisId } = this.source.ids;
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
    return { name: 'addParticipant', by: mentorId, input };
  }

  private leave(
    { periodId }: Stay,
    { at, by, idleDays }: NonNullable<StudentStay['gone']>,
  ): StreamPolisStep {
    const { polisId } = this.source.ids;
    const happened = { day: this.day(at) };
    if (by === 'self') {
      return {
        name: 'leaveParticipation',
        by: this.userId,
        input: { polisId, periodId, basis: 'Ушёл сам', happened },
      };
    }
    const basis = this.idle(idleDays);
    return {
      name: 'endParticipation',
      input: { polisId, personId: this.userId, periodId, basis, happened },
    };
  }

  private idle(days: number | undefined): string {
    if (days === undefined) return 'Участие в потоке закончено';
    const word = DAY_WORDS[DAYS.select(days)] ?? 'дней';
    return `${days} ${word} без занятий`;
  }

  /** Последняя по времени запись человека в потоке: исход — её. */
  private lastRecord(): StudentAr | undefined {
    return this.source.records.reduce<StudentAr | undefined>(
      (last, record) =>
        last !== undefined && last.view().enrolledAt > record.view().enrolledAt
          ? last
          : record,
      undefined,
    );
  }

  /** День в polis — по UTC. */
  private day(at: Timestamp): string {
    return new Date(at).toISOString().slice(0, 10);
  }

  private gap(kind: StreamPolisGap['kind']): StreamPolisGap {
    return { kind, userId: this.userId };
  }
}
