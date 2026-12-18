import type { StudentCard } from '@o-scl/domain/stream/contract';
import type { StudyRecordStateName } from '@o-scl/ui';
import type {
  StudyPauseState,
  StudyStatusData,
  StudyStatusLine,
} from './study-status.types';

const DAY_HOURS = 24;

/** Поля карточки прогресса, из которых строится статус. */
type StatusCard = Pick<
  StudentCard,
  | 'lagLevel'
  | 'lagReason'
  | 'hoursSinceLastActivity'
  | 'hoursSinceLastStudy'
  | 'idleFrom'
  | 'idleFromStudy'
  | 'pauseInIdleLastDay'
>;

/**
 * Строка статуса, паузы в потоке и последнее занятие по состоянию записи,
 * карточке прогресса и паузе записи. «Ждёт итога» важнее отставания и паузы;
 * на паузе — «на паузе по …» без дней и темпа (К-5); у итога, выбывшего и не
 * начавшего учёбу статуса нет. Причину отставания (без занятий или темп ниже
 * группы) даёт домен (`lagReason`), порогов здесь нет. Дни без занятий
 * называют начало счёта, когда он не от последнего занятия, и паузу
 * нынешнего простоя (К-5а). Паузы в потоке — у любой записи, где они были
 * (К-11). Последнее занятие — только при учёбе и только если занятия были:
 * часы — с занятия (`hoursSinceLastStudy`), а не с активности простоя.
 */
export class StudyStatus {
  private constructor() {}

  static of(
    state: StudyRecordStateName,
    card: StatusCard,
    pause: StudyPauseState,
  ): StudyStatusData {
    const pauses =
      pause.count > 0
        ? {
            pauses: {
              count: pause.count,
              days: pause.days,
              termDays: pause.termDays,
            },
          }
        : {};
    if (state !== 'studying' && state !== 'programDone') return pauses;
    const hours = card.hoursSinceLastStudy;
    return {
      status: StudyStatus.statusOf(state, card, pause),
      ...pauses,
      ...(hours === undefined ? {} : { lastActivity: { hours } }),
    };
  }

  private static statusOf(
    state: 'studying' | 'programDone',
    card: StatusCard,
    pause: StudyPauseState,
  ): StudyStatusLine {
    if (state === 'programDone') return { kind: 'awaitsOutcome' };
    if (pause.current !== undefined) {
      return { kind: 'paused', lastDay: pause.current.lastDay };
    }
    if (card.lagLevel === 'critical') return StudyStatus.idle('longIdle', card);
    if (card.lagLevel === 'on_track') return { kind: 'onTrack' };
    return card.lagReason === 'idle'
      ? StudyStatus.idle('idle', card)
      : { kind: 'slowPace' };
  }

  /** Дни без занятий с началом счёта (не от последнего занятия) и паузой простоя. */
  private static idle(
    kind: 'idle' | 'longIdle',
    card: StatusCard,
  ): StudyStatusLine {
    return {
      kind,
      days: Math.round(card.hoursSinceLastActivity / DAY_HOURS),
      ...(card.idleFromStudy && card.idleFrom !== undefined
        ? { from: card.idleFrom }
        : {}),
      ...(card.pauseInIdleLastDay === undefined
        ? {}
        : { pauseLastDay: card.pauseInIdleLastDay }),
    };
  }
}
