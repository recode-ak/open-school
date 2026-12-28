import * as v from 'valibot';

/**
 * Виды достижений профиля в порядке показа. Набор открытый: новый вид —
 * значение здесь, его слово в представлении и источник в коде профиля.
 */
export const ACHIEVEMENT_KINDS = ['student', 'mentor', 'author'] as const;

/** Вид достижения профиля. */
export type AchievementKind = (typeof ACHIEVEMENT_KINDS)[number];

/** Виды, которые хранит сервис потоков: молчит он — есть ли они, неизвестно. */
export const STREAM_ACHIEVEMENT_KINDS = [
  'student',
  'mentor',
] as const satisfies readonly AchievementKind[];

/** Вид достижения, о котором сервис может промолчать. */
export type StreamAchievementKind = (typeof STREAM_ACHIEVEMENT_KINDS)[number];

/** Виды, о которых сервис не ответил: на их месте — слова `NOT_RECEIVED`. */
export const SilentKindsVo = v.pipe(
  v.optional(v.array(v.picklist(STREAM_ACHIEVEMENT_KINDS))),
  v.description(
    'Виды участия, о которых сервис не ответил: есть ли они, неизвестно; ответил — нет',
  ),
);
