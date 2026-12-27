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
   * ещё не затёрта. Нет — по самой записи.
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
};

export type PastPlan = {
  readonly founded: PastDay;
  readonly closed?: PastDay;
  readonly people: readonly PastPerson[];
  /** Чего polis ещё не знает, по порядку. */
  readonly steps: readonly StreamPolisStep[];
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

/** Что после переноса осталось бы сверке. */
export type PastRest = {
  readonly steps: number;
  readonly gaps: readonly string[];
};

/** Шаг и ответ polis — для того, кто переносит. */
export type PastStep = StreamPolisStep;
export type PastNow = StreamPolisNow;
export type PastIds = StreamPolisIds;
