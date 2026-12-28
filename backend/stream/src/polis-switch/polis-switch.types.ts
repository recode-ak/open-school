import type {
  StreamParticipant,
  StreamPolis,
  StreamRecordState,
  StreamState,
  StudentRecordState,
  StudentState,
} from '@o-scl/domain/stream';
import type { LocalZone } from '@o-scl/kernel';
import type { AppContext } from 'dmg-core/app';
import type { StreamPolisReader } from '../polis/stream-polis-reader';

/** Записи прежних файлов: потоки и студенты целиком. */
export type StreamRows = {
  readonly streams: readonly StreamState[];
  readonly students: readonly StudentState[];
};

/** Школьные половины тех же записей. */
export type StreamHalves = {
  readonly streams: readonly StreamRecordState[];
  readonly students: readonly StudentRecordState[];
};

/** Где лежат половины: их читают репозитории новой версии. */
export type HalfFiles = {
  readonly streamFile: string;
  readonly studentFile: string;
};

export type SwitchSource = {
  readonly reader: Pick<
    StreamPolisReader,
    'polises' | 'participants' | 'participations'
  >;
  readonly schoolPolisId: string;
  /** Зона школы: день исхода у неё бывает другим, чем по UTC. */
  readonly zone: LocalZone;
  readonly logger: AppContext['logger'];
};

/** Вторые половины по id потока. */
export type SwitchPolis = {
  readonly polises: ReadonlyMap<string, StreamPolis>;
  readonly participants: ReadonlyMap<string, readonly StreamParticipant[]>;
};

/** Половины, прочитанные вместе с polis; `problems` — чего собрать не вышло. */
export type SwitchRead = StreamRows & { readonly problems: readonly string[] };

/**
 * Чем запись вместе с polis законно отличается от прежней:
 * - `came_day` — день прихода в polis примерный, по началу потока;
 * - `gone_day` — у восстановленного периода школа помнит день правки, а polis —
 *   день ухода из прежних копий;
 * - `outcome_zone` — день исхода по UTC тот же, по зоне школы — следующий;
 * - `completed_at` — момента завершения школа не помнила, теперь он есть;
 * - `authors` — кто запустил и завершил поток, хранит polis;
 * - `came`, `gone_by` — у восстановленного периода школа не знала, как человек
 *   пришёл и кто закончил участие, polis знает;
 * - `first_outcome` — момент первого исхода есть только у новой версии.
 */
export type SwitchDifferenceKind =
  | 'came_day'
  | 'gone_day'
  | 'outcome_zone'
  | 'completed_at'
  | 'authors'
  | 'came'
  | 'gone_by'
  | 'first_outcome';

export type SwitchDifference = {
  readonly kind: SwitchDifferenceKind;
  /** Поток или запись студента. */
  readonly id: string;
  /** Оба дня — у `came_day` и `gone_day`. */
  readonly days?: { readonly school: string; readonly polis: string };
};

/** Сравнение прежних записей с тем, что прочтёт новая версия. */
export type SwitchComparison = {
  readonly differences: readonly SwitchDifference[];
  /** Отличия, которых быть не должно; есть хоть одно — писать нельзя. */
  readonly problems: readonly string[];
};
