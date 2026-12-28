import type { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import type {
  GetUserStudyUcDef,
  ListStreamsUcDef,
  UserStudy,
} from '@o-scl/domain/stream/contract';
import type {
  AchievementKind,
  ParticipationVo,
  StreamAchievementKind,
} from '@o-scl/ui';
import type { AnyUseCaseDef, DomainError } from 'dmg-core';
import type { ReadPort } from 'dmg-ui';

/** Источники достижений карточки: нашлось ли у человека то, что их даёт. */
export type AchievementSources = {
  /** Участвовал хотя бы в одном потоке. */
  readonly student: boolean;
  /** Ведёт или вёл хотя бы один поток. */
  readonly mentor: boolean;
  /** Автор хотя бы одного курса. */
  readonly courses: boolean;
};

/** Источники достижений по видам: студент — участия, ментор — потоки, автор — курсы. */
type Reads<D extends readonly AnyUseCaseDef[]> = ReadPort<{
  readonly reads: D;
}>;

/** Порт чтения всех источников. */
export type AchievementRead = Reads<
  [typeof GetUserStudyUcDef, typeof ListStreamsUcDef, typeof ListCoursesUcDef]
>;

/** Порт без источника студента: его знает узел по своему чтению. */
export type AchievementReadSkipStudent = Reads<
  [typeof ListStreamsUcDef, typeof ListCoursesUcDef]
>;

/** Порт без источника ментора. */
export type AchievementReadSkipMentor = Reads<
  [typeof GetUserStudyUcDef, typeof ListCoursesUcDef]
>;

/** Порт без источников автора. */
export type AchievementReadSkipAuthor = Reads<
  [typeof GetUserStudyUcDef, typeof ListStreamsUcDef]
>;

/** О чём сервис не ответил: какие виды неизвестны и сам отказ. */
export type AchievementsSilence = {
  readonly kinds: StreamAchievementKind[];
  readonly refusal: DomainError;
};

/** Результат сбора: достижения, их сводка и участия, если их читали. */
export type AchievementsLoaded = {
  readonly kinds: AchievementKind[];
  /** Число за каждым заработанным видом; у пропущенного `skip` вида — нет. */
  readonly participation: ParticipationVo;
  /** Участия человека; нет — чтение пропущено или отказало. */
  readonly study?: UserStudy;
  /** Сервис промолчал; ответил или отказал иначе — нет. */
  readonly silence?: AchievementsSilence;
};
