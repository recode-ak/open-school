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

/** Что станет с тем, кого `back` пропускает. */
export type UsersMovePassed = { readonly uuid: string } & (
  | { readonly fate: 'bot' }
  | {
      /** Запись прежняя. */
      readonly fate: 'prior';
      readonly person: PriorUser;
      /** Имена полей, перемены которых не внесены. */
      readonly withheld: readonly string[];
    }
  | {
      /** В файле его не будет. */
      readonly fate: 'absent';
      /** Роли платформы, которые пропадут. */
      readonly roles: readonly PriorRole[];
      /** Чья запись с его номером: прежняя версия узнает в нём этого человека. */
      readonly holder?: string;
    }
);

/** Что увидела команда: из чего соберёт, что соберёт и что мешает. */
export type UsersMovePreview = {
  /** Исходные файлы, какими их видели: перед записью и после сверяются с диском. */
  readonly sources: readonly UsersMoveFile[];
  /** Собранные записи; нет — собирать не из чего. */
  readonly rows?: readonly { readonly uuid: string }[];
  /** Есть хоть одна — записывать нельзя. */
  readonly issues: readonly UsersMoveIssue[];
  /** Файл уже лежит; помех нет — значит, совпал с собранным. */
  readonly lies: boolean;
};

/** Команда переезда: разговор с оператором у всех один. */
export interface UsersMoveCommand<P extends UsersMovePreview> {
  /** Какой файл появится, от каталога данных. */
  readonly target: string;
  /** Что в нём — «сколько чего»: «участников». */
  readonly noun: string;
  /** Только читает. */
  preview(): Promise<P>;
  /** Отчёт о том, что увидено: числа, uuid, имена полей. */
  report(seen: P): string[];
  /** Пишет увиденное. Файл за это время изменился — не пишет и называет его. */
  write(seen: P): Promise<string | undefined>;
  /** Записанное — с диска. */
  verify(seen: P): Promise<UsersMoveIssue[]>;
}

export type UsersMoveMembersPreview = UsersMovePreview & {
  /** Людей в прежнем файле; нет — он не прочёлся. */
  readonly people?: number;
  readonly skipped: readonly UsersMoveSkipped[];
  readonly rows?: readonly MemberRow[];
};
