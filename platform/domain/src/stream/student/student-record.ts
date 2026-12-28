import type { Timestamp } from 'dmg-core';
import type { StreamPolisIds } from '../stream-polis.types';
import { StudentArDef } from './student.ar';
import {
  MODULE_OUTCOMES,
  type StudentState,
  type StudentStay,
} from './student.state';
import type {
  RecordStay,
  StreamParticipant,
  StudentMark,
  StudentRecordRead,
  StudentRecordState,
} from './student-record.types';
import { StudentStays } from './student-stays';

type Period = StreamParticipant['periods'][number];
/** Участие и исход записи — то, чего нет в школьной половине. */
type Polis = Pick<StudentState, 'status' | 'outcomeBy' | 'abandonDetails'>;

/**
 * Запись студента из двух половин: школьной (`StudentRecordState`) и участника
 * потока в polis. Пока стоит «начато», сделанное им в polis не учитывается:
 * запись видна такой, какой была до действия.
 *
 * @see ./student-record.test.ts
 */
export class StudentRecord {
  constructor(
    private readonly half: StudentRecordState,
    private readonly participant: StreamParticipant | undefined,
  ) {}

  /** Школьная половина состояния — её пишет репозиторий. */
  static half(
    state: StudentState,
    ids: Pick<StreamPolisIds, 'periodId'>,
  ): StudentRecordState {
    const { status, outcomeBy: _, stays: _stays, ...own } = state;
    const isRequest = status === 'requested' || status === 'declined';
    return {
      ...own,
      ...(isRequest && { request: status }),
      ...(status === 'enrolled' && { awaitsLaunch: true }),
      stays: new StudentStays(state).all().map((stay) => ({
        periodId: stay.periodId ?? ids.periodId(state.uuid, stay),
        from: stay.from,
        ...(stay.gone && { goneAt: stay.gone.at }),
        ...(stay.gone?.idleDays !== undefined && {
          idleDays: stay.gone.idleDays,
        }),
      })),
    };
  }

  /** Отметка записи — по полям школы: polis для неё не нужен. */
  static mark({
    uuid,
    streamId,
    userId,
    version,
    begun,
  }: Omit<StudentMark, 'calledAt'> & Pick<StudentState, 'begun'>): StudentMark {
    return {
      uuid,
      streamId,
      userId,
      version,
      ...(begun && { calledAt: begun.calledAt }),
    };
  }

  /**
   * Могла ли учёба кончиться позже `since` — по точным моментам школы, до
   * обращения к polis. Ушедшего прямо в polis здесь нет: моментов у школы нет.
   */
  static mayHaveEndedSince(
    { completedAt, stays }: StudentRecordState,
    since: Timestamp,
  ): boolean {
    const moments = [completedAt, stays.at(-1)?.goneAt];
    return moments.some((at) => at !== undefined && at > since);
  }

  /**
   * Не раньше ли `since` день, которым исход или уход записан в polis: у
   * дописанного задним числом момент школы может быть моментом записи. День в
   * polis — по UTC и без часа, поэтому день самого `since` ещё подходит.
   */
  isEndDaySince(since: Timestamp): boolean {
    const { periodId } = this.half.stays.at(-1) ?? {};
    const last = this.participant?.periods.find(
      (it) => it.periodId === periodId,
    );
    const end = this.participant?.outcome ?? last?.gone;
    const day = end?.happened?.day;
    return (
      day === undefined || day >= new Date(since).toISOString().slice(0, 10)
    );
  }

  read(): StudentRecordRead {
    const { request, awaitsLaunch, stays: own, ...rest } = this.half;
    const stays: StudentStay[] = [];
    for (const stay of own) {
      const period = this.participant?.periods.find(
        ({ periodId }) => periodId === stay.periodId,
      );
      if (period === undefined && rest.begun?.action !== 'enroll') {
        return { problem: 'no_period' };
      }
      stays.push(this.stay(stay, period, stay === own.at(-1)));
    }
    const state: StudentState = {
      ...rest,
      ...this.polis(stays.at(-1)),
      ...(request === undefined && { stays }),
    };
    return this.isOutcomeForeign()
      ? { state, problem: 'foreign_outcome' }
      : { state };
  }

  private stay(
    { periodId, from, goneAt, idleDays }: RecordStay,
    period: Period | undefined,
    isLast: boolean,
  ): StudentStay {
    const how = period?.came.how ?? 'joined';
    const stay: StudentStay = {
      periodId,
      from,
      came: how === 'joined' ? 'self' : 'accepted',
    };
    const at = goneAt ?? (isLast ? this.goneInPolis(period) : undefined);
    if (at === undefined) return stay;
    const isSelf = period?.gone?.how === 'left';
    const byOther = idleDays === undefined ? 'mentor' : 'platform';
    return {
      ...stay,
      gone: {
        at,
        by: isSelf ? 'self' : byOther,
        ...(idleDays !== undefined && { idleDays }),
      },
    };
  }

  /**
   * Уход, о котором школа не знает: закончили в самом polis. Принятый в члены
   * полиса не ушёл, а начатый уход школа ещё не записала.
   */
  private goneInPolis(period: Period | undefined): Timestamp | undefined {
    const gone = period?.gone;
    const action = this.half.begun?.action;
    if (gone === undefined || gone.how === 'accepted') return undefined;
    if (action === 'drop' || action === 'abandon') return undefined;
    const day = gone.happened?.day;
    return day === undefined ? gone.at : Date.parse(day);
  }

  /** Статус — по первому, что подошло (таблица брифа Ф6). */
  private polis(last: StudentStay | undefined): Polis {
    const { request, begun, awaitsLaunch, abandonDetails } = this.half;
    if (request !== undefined) return { status: request };
    if (begun?.was !== undefined) {
      const { status, by } = begun.was;
      return { status, ...(by && { outcomeBy: by }) };
    }
    const outcome = this.outcome();
    if (outcome !== undefined) {
      const by = this.participant?.outcome?.by?.personId;
      return { status: outcome, ...(by && { outcomeBy: by }) };
    }
    if (last?.gone !== undefined) {
      const isKnown = this.half.stays.at(-1)?.goneAt !== undefined;
      if (isKnown || abandonDetails) return { status: 'abandoned' };
      const details =
        last.gone.by === 'self'
          ? ({ who: 'self', cause: 'voluntary' } as const)
          : ({ who: 'mentor', cause: 'by_mentor' } as const);
      return { status: 'abandoned', abandonDetails: details };
    }
    return { status: awaitsLaunch ? 'enrolled' : 'active' };
  }

  /** Исход модуля, если итог в polis сказан словами школы. */
  private outcome() {
    const text = this.participant?.outcome?.text;
    return MODULE_OUTCOMES.find(
      (it) => StudentArDef.statuses[it].label === text,
    );
  }

  private isOutcomeForeign(): boolean {
    return (
      this.half.request === undefined &&
      this.participant?.outcome !== undefined &&
      this.outcome() === undefined
    );
  }
}
