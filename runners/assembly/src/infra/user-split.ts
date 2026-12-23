import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { OldUserRecord } from '@o-scl/be-user';
import { JsonFile } from 'dmg-core/app';
import { DATA_FILES, WORLD_FILE } from '../data-layout';
import type {
  SplitDirection,
  SplitIssue,
  SplitOutcome,
  SplitPreview,
  SplitRow,
  SplitWritten,
} from './user-split.types';
import { UserSplitBlockers } from './user-split-blockers';
import { UserSplitCheck } from './user-split-check';
import { UserSplitFile } from './user-split-file';
import { UserSplitPerson } from './user-split-person';
import { UserSplitSummary } from './user-split-summary';
import { UserSplitTransfer } from './user-split-transfer';

/**
 * Перенос записей людей живого каталога: роль автора и личка — к участникам
 * (`apply`) и обратно (`rollback`), для выпуска, который прежних записей не
 * принимает, и отката с него. Бот в это время стоит: замка между процессами нет.
 *
 * Запись отказывает сама — помеха, файлы не те, что видел предпросмотр, — и
 * сверяет себя с диска. Файл людей пишется последним: оборвалась — люди прежние
 * целиком, новая версия не запустится, повтор начнёт заново. Временно: снять
 * вместе с `OldUserRecord`, долг — в `docs/roadmap/debt/code.md`.
 */
export class UserSplit {
  private constructor(readonly dbDir: string) {}

  /** `dbDir` — полным путём или от текущего каталога. */
  static at(dbDir: string): UserSplit {
    return new UserSplit(resolve(dbDir));
  }

  /** Только читает. */
  async preview(direction: SplitDirection): Promise<SplitPreview> {
    const { users, members } = await this.read();
    const old = OldUserRecord.count(users.rows);
    const world = existsSync(join(this.dbDir, WORLD_FILE));
    return {
      users,
      members,
      blockers: UserSplitBlockers.of(direction, users, members, world),
      needed:
        direction === 'forward' ? old > 0 : old < (users.rows?.length ?? 0),
      ...(users.rows && {
        summary: UserSplitSummary.of(users.rows, members.rows ?? []),
      }),
    };
  }

  /** Перенос к участникам: файл участников строится заново, лежащий заменяется. */
  apply(seen: SplitPreview, written: SplitWritten): Promise<SplitOutcome> {
    return this.move('forward', seen, written);
  }

  /** Обратный перенос: пишется только файл людей. */
  rollback(seen: SplitPreview, written: SplitWritten): Promise<SplitOutcome> {
    return this.move('back', seen, written);
  }

  /**
   * Годны ли оба файла нового вида; со снимком `snapshotDir` — и те ли в них
   * люди, права и личка, что были до переноса. Пусто — сошлось. Только читает.
   */
  async verify(snapshotDir?: string): Promise<SplitIssue[]> {
    const { users, members } = await this.read();
    const issues = UserSplitBlockers.ofSplit(users, members);
    if (snapshotDir === undefined || !users.rows || !members.rows)
      return issues;
    const snapshot = await UserSplitFile.read(snapshotDir, DATA_FILES.user);
    const file = `снимок ${snapshot.file}`;
    if (snapshot.rows === undefined) {
      return [...issues, ...snapshot.issues.map((i) => ({ ...i, file }))];
    }
    if (
      snapshot.rows.length === 0 ||
      OldUserRecord.count(snapshot.rows) < snapshot.rows.length
    ) {
      const problem = 'сверять не с чем: в нём не прежние записи людей';
      return [...issues, { file, problem }];
    }
    return [
      ...issues,
      ...UserSplitCheck.compare(
        'forward',
        UserSplitPerson.all(snapshot.rows, []),
        users.rows,
        members.rows,
      ),
    ];
  }

  private async move(
    direction: SplitDirection,
    seen: SplitPreview,
    written: SplitWritten,
  ): Promise<SplitOutcome> {
    const now = await this.preview(direction);
    if (!now.users.sameAs(seen.users) || !now.members.sameAs(seen.members)) {
      return { kind: 'changed' };
    }
    if (now.blockers.length > 0) {
      return { kind: 'blocked', issues: now.blockers };
    }
    if (!now.needed) return { kind: 'nothing' };
    const people = now.users.rows ?? [];
    const lying = now.members.rows ?? [];
    if (direction === 'forward') {
      const next = UserSplitTransfer.forward(people);
      await this.write(DATA_FILES.member, next.members, written);
      await this.write(DATA_FILES.user, next.users, written);
    } else {
      const next = UserSplitTransfer.back(people, lying);
      await this.write(DATA_FILES.user, next, written);
    }
    const { users, members } = await this.read();
    const issues =
      users.rows && members.rows
        ? UserSplitCheck.compare(
            direction,
            UserSplitPerson.all(people, lying),
            users.rows,
            members.rows,
          )
        : [...users.issues, ...members.issues];
    return issues.length === 0
      ? { kind: 'done' }
      : { kind: 'mismatch', issues };
  }

  private async write(
    file: string,
    rows: readonly SplitRow[],
    written: SplitWritten,
  ): Promise<void> {
    await new JsonFile(join(this.dbDir, file)).write(rows);
    written(file);
  }

  private async read() {
    const [users, members] = await Promise.all([
      UserSplitFile.read(this.dbDir, DATA_FILES.user),
      UserSplitFile.read(this.dbDir, DATA_FILES.member),
    ]);
    return { users, members };
  }
}
