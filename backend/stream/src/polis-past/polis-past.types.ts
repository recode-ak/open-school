import type {
  StreamAr,
  StreamPolisIds,
  StreamPolisNow,
  StreamPolisStep,
  StudentAr,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';

/** День события прошлого, как его принимает polis; день — по UTC. */
export type PastDay = {
  readonly day: string;
  readonly approximate?: true;
  readonly imported: true;
};

/** Прошлый поток школы и всё, что нужно для его переноса. */
export type PastSource = {
  readonly stream: StreamAr;
  readonly students: readonly StudentAr[];
  readonly ids: StreamPolisIds;
  readonly name: string;
  /** Кто переносит: от его имени поток заводится и закрывается. */
  readonly moverId: string;
  /**
   * Запись → когда человек ушёл: из прежних копий данных, где отметка ухода
   * ещё не затёрта. Нет — день в отчёт по самой записи, и это помеха.
   */
  readonly leftAt: ReadonlyMap<string, Timestamp>;
  /** Сейчас: дней позже polis не проверяет. */
  readonly at: Timestamp;
};

/** Строка отчёта о человеке: дни и исход, как они уйдут в polis. */
export type PastPerson = {
  readonly userId: string;
  readonly came: PastDay;
  readonly gone?: PastDay;
  readonly outcome?: string;
  readonly outcomeDay?: PastDay;
};

export type PastPlan = {
  readonly founded: PastDay;
  readonly closed?: PastDay;
  readonly people: readonly PastPerson[];
  /** Чего polis ещё не знает, по порядку. */
  readonly steps: readonly StreamPolisStep[];
  /** Шаги — накопленное после переноса, а не прошлое. */
  readonly isAccrued?: true;
  /** Почему писать нельзя: записанный день не исправить. */
  readonly problems: readonly string[];
};

/** Где лежат записи школы и чем дополнить то, чего в них нет. */
export type PastStreamsInput = {
  readonly streamFile: string;
  readonly studentFile: string;
  readonly schoolId: string;
  /** Полис школы: родитель полисов потоков. */
  readonly schoolPolisId: string;
  readonly moverId: string;
  /** Последний номер, выданный до нумератора. */
  readonly lastBefore: number;
  /** Файл уходов (`PastLeft`). */
  readonly leftFile?: string;
  readonly at: Timestamp;
};

/** Номер потока; `isRecorded` нет — взят из названия и в школе не записан. */
export type PastNumber = {
  readonly streamId: string;
  readonly title: string;
  readonly number?: number;
  readonly isRecorded: boolean;
};

/** Прошлый поток для разговора с оператором. */
export type PastStreamAbout = PastNumber & {
  readonly moduleId: string;
  readonly leaderId: string;
  readonly ids: StreamPolisIds;
};

/** Шаг и ответ polis — для того, кто переносит. */
export type PastStep = StreamPolisStep;
export type PastNow = StreamPolisNow;
export type PastIds = StreamPolisIds;

/**
 * Расхождение прошлого потока с polis, которого шаги не закрывают:
 * - `past_stream`, `past_period`, `past_outcome` — случилось до того, как школа
 *   стала помнить периоды и авторов: пишет команда переноса;
 * - `foreign_participant`, `foreign_period`, `foreign_outcome` — есть в polis,
 *   нет в школе;
 * - `gone_in_polis` — в школе учится, в polis участие закончено, или закончено
 *   позже, чем человек вернулся в школе;
 * - `became_member` — в polis принят в члены, участником его не завести;
 * - `closed_in_polis` — полис или проект закрыт, а поток в школе не завершён;
 * - `no_day` — школа не помнит дня исхода или завершения.
 */
export type AccruedGap = {
  readonly kind:
    | 'past_stream'
    | 'past_period'
    | 'past_outcome'
    | 'foreign_participant'
    | 'foreign_period'
    | 'foreign_outcome'
    | 'gone_in_polis'
    | 'became_member'
    | 'closed_in_polis'
    | 'no_day';
  /** О ком речь; нет — о потоке целиком. */
  readonly userId?: string;
};

/** Чем поток школы отличается от своего полиса. */
export type AccruedDiff = {
  readonly steps: readonly StreamPolisStep[];
  readonly gaps: readonly AccruedGap[];
};
