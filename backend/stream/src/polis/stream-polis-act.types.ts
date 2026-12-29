import type {
  STREAM_POLIS_REFUSALS,
  StreamAr,
  StreamErrors,
  StreamNumeratorAr,
  StudentAr,
  StudentMark,
} from '@o-scl/domain/stream';
import type { CoreError, DomainError, ErrorOf } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';
import type { ActPolisPort } from './act-polis.types';
import type { StepsOutcome } from './stream-polis-steps.types';

/** Чем операция или задание делится с действием потока. */
export type StreamPolisActPort = ActPolisPort & {
  readonly deps: Pick<
    StreamDeps,
    | 'streams'
    | 'students'
    | 'streamNumerators'
    | 'polis'
    | 'schoolZone'
    | 'topicLifetimeDays'
    | 'taskTurns'
    | 'app'
    | 'facades'
  >;
  /** Отдельная единица работы: «начато» фиксируется до polis. */
  readonly createUow: () => UnitOfWork;
};

/** Отказ действия потока, причину которого видит человек. */
export type StreamPolisError =
  | ErrorOf<(typeof STREAM_POLIS_REFUSALS)[number]>
  | ErrorOf<typeof StreamErrors.POLIS_SILENT>
  | CoreError;

/** Новый поток, ещё не записанный. */
export type CreatedStream = {
  /** Из `StreamAr.createBegun`. */
  readonly stream: StreamAr;
  /** Уже выдал потоку номер. */
  readonly numerator: StreamNumeratorAr;
  readonly moduleTitle: string;
};

/** Перемена потока, решённая по прочитанному. */
export type StreamChange<K extends 'activate' | 'complete'> = {
  readonly action: K;
  readonly stream: StreamAr;
  /** Автор — он же войдёт в полис организатором. */
  readonly by: string;
  /** Записи потока и их отметки до чтения: от исходов зависят слова в polis. */
  readonly settled?: {
    readonly students: readonly StudentAr[];
    readonly seen: readonly StudentMark[];
  };
};

/** Что нужно шагам начатого действия, кроме самого потока. */
export type StreamStepsSource = {
  /** Название модуля — им назван полис; нужно только созданию. */
  readonly moduleTitle?: string;
  /** Записи потока; созданию не нужны. */
  readonly students?: readonly StudentAr[];
  /** Кто уже ведёт полис потока. */
  readonly organizers?: ReadonlySet<string>;
};

/**
 * Чем кончилось действие. `unfinished` — в polis записано всё, а школьная
 * половина нет: её допишет разбор.
 */
export type StreamActOutcome =
  | StepsOutcome
  | { readonly kind: 'unfinished'; readonly error: DomainError };
