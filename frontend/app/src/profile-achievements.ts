import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  GetUserStudyUcDef,
  ListStreamsUcDef,
} from '@o-scl/domain/stream/contract';
import {
  ACHIEVEMENT_KINDS,
  type AchievementKind,
  type ParticipationVo,
  STREAM_ACHIEVEMENT_KINDS,
  type StreamAchievementKind,
} from '@o-scl/ui';
import type { DomainError, Result } from 'dmg-core';
import type {
  AchievementRead,
  AchievementReadSkipAuthor,
  AchievementReadSkipMentor,
  AchievementReadSkipStudent,
  AchievementSources,
  AchievementsLoaded,
  AchievementsSilence,
} from './profile-achievements.types';
import { Silence } from './silence';

/**
 * Достижения человека: единственное место, где читаются источники (карточка
 * и окна) и решается, каким чтением какой вид заработан и сколько за ним
 * участий. Порядок — набор `ACHIEVEMENT_KINDS`, а не порядок нахождения;
 * автором делают курсы. Отказ чтения — вида нет, а не отказ узла; промолчал
 * сервис — вид назван в `silence`: что с ним делать, решает узел.
 * Новый вид — строка в `EARNED`.
 *
 * @see ./profile-achievements.test.ts
 */
export class ProfileAchievements {
  private static readonly EARNED: Readonly<
    Record<AchievementKind, (sources: AchievementSources) => boolean>
  > = {
    student: (sources) => sources.student,
    mentor: (sources) => sources.mentor,
    author: (sources) => sources.courses,
  };

  private constructor() {}

  /** Заработанные виды в порядке набора. */
  static of(sources: AchievementSources): AchievementKind[] {
    return ACHIEVEMENT_KINDS.filter((kind) =>
      ProfileAchievements.EARNED[kind](sources),
    );
  }

  /**
   * Читает источники параллельно. `skip` — вид, который узел знает по своему
   * основному чтению: его источники не читаются (дважды одно и то же не
   * читаем), вида в ответе нет, а порт требует только читаемые источники.
   */
  static load(
    read: AchievementReadSkipStudent,
    userId: string,
    skip: 'student',
  ): Promise<AchievementsLoaded>;
  static load(
    read: AchievementReadSkipMentor,
    userId: string,
    skip: 'mentor',
  ): Promise<AchievementsLoaded>;
  static load(
    read: AchievementReadSkipAuthor,
    userId: string,
    skip: 'author',
  ): Promise<AchievementsLoaded>;
  static load(
    read: AchievementRead,
    userId: string,
    skip?: AchievementKind,
  ): Promise<AchievementsLoaded>;
  static async load(
    narrow:
      | AchievementRead
      | AchievementReadSkipStudent
      | AchievementReadSkipMentor
      | AchievementReadSkipAuthor,
    userId: string,
    skip?: AchievementKind,
  ): Promise<AchievementsLoaded> {
    // Перегрузки выше требуют порт с источниками, которые не пропущены `skip`;
    // пропущенные ниже не вызываются.
    const read = narrow as AchievementRead;
    const [study, mentored, courses] = await Promise.all([
      skip === 'student' ? undefined : read(GetUserStudyUcDef, { userId }),
      skip === 'mentor'
        ? undefined
        : read(ListStreamsUcDef, { mentorId: userId }),
      skip === 'author'
        ? undefined
        : read(ListCoursesUcDef, { authorId: userId }),
    ]);
    const counts = {
      student: study?.ok === true ? study.value.streams.length : 0,
      mentor: mentored?.ok === true ? mentored.value.length : 0,
      courses: courses?.ok === true ? courses.value.length : 0,
    };
    const kinds = ProfileAchievements.of({
      student: counts.student > 0,
      mentor: counts.mentor > 0,
      courses: counts.courses > 0,
    });
    const participation = ProfileAchievements.participationOf(kinds, counts);
    const silence = ProfileAchievements.silenceOf({
      student: study,
      mentor: mentored,
    });
    return {
      kinds,
      participation,
      ...(study?.ok === true ? { study: study.value } : {}),
      ...(silence === undefined ? {} : { silence }),
    };
  }

  /** Виды, чтение которых встретило молчащий сервис; таких нет — `undefined`. */
  private static silenceOf(
    answers: Readonly<
      Record<StreamAchievementKind, Result<unknown, DomainError> | undefined>
    >,
  ): AchievementsSilence | undefined {
    const silent = STREAM_ACHIEVEMENT_KINDS.flatMap((kind) => {
      const answer = answers[kind];
      return answer?.ok === false && Silence.is(answer.error)
        ? [{ kind, refusal: answer.error }]
        : [];
    });
    const [first] = silent;
    return (
      first && { kinds: silent.map(({ kind }) => kind), refusal: first.refusal }
    );
  }

  /** Сводка участия: число за каждым заработанным видом, незаработанного нет. */
  private static participationOf(
    kinds: readonly AchievementKind[],
    counts: {
      readonly student: number;
      readonly mentor: number;
      readonly courses: number;
    },
  ): ParticipationVo {
    return {
      ...(kinds.includes('student') ? { student: counts.student } : {}),
      ...(kinds.includes('mentor') ? { mentor: counts.mentor } : {}),
      ...(kinds.includes('author')
        ? { author: { courses: counts.courses } }
        : {}),
    };
  }
}
