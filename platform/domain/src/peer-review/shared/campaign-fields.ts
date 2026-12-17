import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Исход судьбы студента — 4-значная проекция:
 * завершил и прошел / завершил и не прошел / забросил / не начал.
 * «Ещё учится» не хранится вовсе; сырые статусы студента сюда не попадают.
 * Общая для кампании и рецензии (снапшот исхода автора).
 */
export const StudentOutcomeSchema = F.picklist(
  ['completed_passed', 'completed_not_passed', 'dropped', 'never_started'],
  'исход судьбы студента',
);

export type StudentOutcome = v.InferOutput<typeof StudentOutcomeSchema>;

/**
 * Кто закончил учёбу в окне «ушёл»: сам (`self`) или «перестал учиться» —
 * записан платформой по сроку без занятий (и прежние записи ментора).
 * Снимок на открытии окна: тексты окна и дела говорят «перестал учиться»
 * только записанному не по своей воле.
 */
export const StudentLeftBySchema = F.picklist(
  ['self', 'stopped'],
  'кто закончил учёбу в окне «ушёл»: сам или «перестал учиться» (платформа; прежние записи ментора)',
);

export type StudentLeftBy = v.InferOutput<typeof StudentLeftBySchema>;

/**
 * Вид судьбы — часть ключа кампании (скоуп, субъект, вид): у вернувшегося
 * студента окно «ушёл» и окно «завершил» — разные кампании. В state не
 * хранится, выводится из исхода (D-36).
 */
export type FateKind = 'completed' | 'left';

/** Вид судьбы по исходу; новый исход без вида не скомпилируется. */
export const FATE_KIND_OF_OUTCOME: Readonly<Record<StudentOutcome, FateKind>> =
  {
    completed_passed: 'completed',
    completed_not_passed: 'completed',
    dropped: 'left',
    never_started: 'left',
  };

/** Контекст кампании — дискриминант payload. Окно судьбы студента потока. */
export const CampaignContextSchema = F.picklist(
  ['stream_fate'],
  'контекст кампании',
);

export type CampaignContext = v.InferOutput<typeof CampaignContextSchema>;

/** Роль автора окна судьбы: субъект или его ментор. */
export const CampaignAuthorRoleSchema = F.picklist(
  ['subject', 'mentor'],
  'роль автора окна: субъект или его ментор',
);

export type CampaignAuthorRole = v.InferOutput<typeof CampaignAuthorRoleSchema>;

/**
 * Момент времени на выходе (UC, payload ошибок): строго число — мс от эпохи,
 * UTC. Для чтения записей — `F.timestamp`.
 */
export const epochMsField = (label: string) =>
  v.pipe(v.number(), v.integer(), v.description(`Время ${label} (мс, UTC)`));
