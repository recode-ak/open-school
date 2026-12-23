import type { MemberModuleDef } from '@o-scl/domain/member/contract';
import type * as v from 'valibot';
import type { UsersMoveFile } from './file';

/** Запись `members.json` — состояние участника по его Def. */
export type MemberRow = v.InferOutput<
  (typeof MemberModuleDef)['aggregates'][0]['state']
>;

/** Что не так и где: место называется, значение — нет (в записях данные людей). */
export type UsersMoveIssue = {
  /** Файл относительно каталога данных, при нём запись (uuid или индекс); либо флаг. */
  readonly at: string;
  readonly problem: string;
};

/** Поля записи `users.json` версии `v0.31.0`, которые берёт сборка участников. */
export type PriorUser = {
  readonly uuid: string;
  readonly telegramId: number;
  readonly roles: readonly PriorRole[];
  /** Нет — неизвестно. */
  readonly directChannel?: MemberRow['directChannel'];
  readonly createdAt: number;
  readonly updatedAt?: number;
};

export type PriorRole = 'GUEST' | 'SUBSCRIBER' | 'MENTOR' | 'AUTHOR' | 'ADMIN';

/** Кого не переносят — что о нём решать оператору. */
export type UsersMoveSkipped = {
  readonly person: PriorUser;
  readonly refs: number;
  /** Нет — какой-то файл не прочесть, ссылок может быть больше. */
  readonly refsExact: boolean;
};

/** Что лежит в каталоге и что из этого соберётся. */
export type UsersMovePreview = {
  /** Прежний файл людей, каким его видели: перед записью сверяется с диском. */
  readonly source: UsersMoveFile;
  readonly skipped: readonly UsersMoveSkipped[];
  /** Собранные участники; нет — в файле людей есть негодная запись. */
  readonly members?: readonly MemberRow[];
  /** Есть хоть одна — записывать нельзя. */
  readonly issues: readonly UsersMoveIssue[];
  /** `members.json` уже лежит; помех нет — значит, совпал с собранным. */
  readonly lies: boolean;
};
