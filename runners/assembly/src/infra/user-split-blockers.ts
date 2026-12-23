import { OldUserRecord } from '@o-scl/be-user';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import * as v from 'valibot';
import { WORLD_FILE } from '../data-layout';
import type { SplitDirection, SplitIssue, SplitRow } from './user-split.types';
import { UserSplitFile } from './user-split-file';
import { UserSplitTransfer } from './user-split-transfer';

/** Роли и личка прежней записи: известные значения, как у прежней схемы. */
const OldRights = v.object({
  roles: v.pipe(
    v.array(v.picklist(['GUEST', 'SUBSCRIBER', 'MENTOR', 'AUTHOR', 'ADMIN'])),
    v.nonEmpty(),
  ),
  directChannel: v.optional(v.picklist(['open', 'blocked'])),
});

const [UserDef] = UserModuleDef.aggregates;
const [MemberDef] = MemberModuleDef.aggregates;

type Kind = 'old' | 'new' | 'mixed';

/**
 * Помехи переносу: пока есть хоть одна, не пишется ничего. Находит все разом, а
 * не первую, — и называет место, а не значение. Годен ли каталог к работе бота,
 * решает `DataDirAudit`; здесь — можно ли переносить, не потеряв прав и лички.
 */
export class UserSplitBlockers {
  private constructor(
    private readonly users: UserSplitFile,
    private readonly members: UserSplitFile,
  ) {}

  /** Помехи переносу в сторону `direction`; `world` — в каталоге тестовый мир. */
  static of(
    direction: SplitDirection,
    users: UserSplitFile,
    members: UserSplitFile,
    world: boolean,
  ): SplitIssue[] {
    const blockers = new UserSplitBlockers(users, members);
    // Прежним людям файл участников построят заново: какой лежит — неважно.
    const needsMembers =
      direction === 'back' || UserSplitBlockers.isNew(users.rows);
    return [
      ...blockers.ofUsers(),
      ...(needsMembers ? blockers.ofMembers() : []),
      ...(direction === 'forward' && world
        ? [
            {
              file: WORLD_FILE,
              problem: 'тестовый мир: в production новая версия не запустится',
            },
          ]
        : []),
    ];
  }

  /** Негодное в файлах нового вида; прежняя запись и участник без человека — тоже. */
  static ofSplit(users: UserSplitFile, members: UserSplitFile): SplitIssue[] {
    const blockers = new UserSplitBlockers(users, members);
    const people = users.rows ?? [];
    const old = people.flatMap((row, index) =>
      OldUserRecord.is(row)
        ? [
            blockers.atUser(
              row,
              index,
              'roles' in row ? 'roles' : 'admin',
              'запись прежнего вида',
            ),
          ]
        : [],
    );
    return [
      ...(old.length > 0 ? old : blockers.ofUsers()),
      ...blockers.ofMembers(),
      ...(users.rows === undefined ? [] : blockers.orphans()),
    ];
  }

  private ofUsers(): SplitIssue[] {
    const { file, rows, issues } = this.users;
    if (rows === undefined) return [...issues];
    if (rows.length === 0) return [{ file, problem: 'ни одной записи' }];
    const kinds = rows.map(UserSplitBlockers.kindOf);
    const uniform = kinds.every((kind) => kind === kinds[0]);
    return [
      ...issues,
      ...(uniform && kinds[0] !== 'mixed'
        ? rows.flatMap((row, index) => this.ofUser(row, index))
        : this.ofMixture(rows, kinds)),
    ];
  }

  /** Прежняя запись проверяется такой, какой станет; новая — как лежит. */
  private ofUser(row: SplitRow, index: number): SplitIssue[] {
    const { file } = this.users;
    if (!OldUserRecord.is(row)) {
      return UserSplitBlockers.bySchema(file, UserDef.state, row, index);
    }
    const rights = v.safeParse(OldRights, row);
    if (!rights.success) {
      const fields = new Set(
        rights.issues.map(({ path }) => String(path?.[0].key)),
      );
      return [...fields].map((field) =>
        this.atUser(row, index, field, 'неизвестное значение'),
      );
    }
    const member = UserSplitTransfer.member(row);
    const person = UserSplitTransfer.person(row);
    const issues = UserSplitBlockers.bySchema(
      file,
      UserDef.state,
      person,
      index,
    );
    // Даты участника — от человека: негодная названа уже у него.
    if (issues.length > 0 || member === undefined) return issues;
    return UserSplitBlockers.bySchema(file, MemberDef.state, member, index);
  }

  /**
   * Прежние и новые вместе: перенос прежних построил бы файл участников заново и
   * стёр бы автора и личку уже перенесённых. Называются записи, которых меньше.
   */
  private ofMixture(
    rows: readonly SplitRow[],
    kinds: readonly Kind[],
  ): SplitIssue[] {
    const count = (kind: Kind) => kinds.filter((k) => k === kind).length;
    const rare: Kind = count('old') < count('new') ? 'old' : 'new';
    const all = `прежних ${count('old')}, новых ${count('new')}, смешанных ${count('mixed')}`;
    return [
      {
        file: this.users.file,
        problem: `прежние и новые записи вперемешку (${all}): верни снимок`,
      },
      ...rows.flatMap((row, index) => {
        const kind = kinds[index];
        if (kind === 'mixed') {
          const field = 'admin' in row ? 'admin' : 'directChannel';
          return [this.atUser(row, index, field, 'поле другого вида записи')];
        }
        if (kind !== rare) return [];
        const problem = kind === 'old' ? 'запись прежняя' : 'запись новая';
        return [this.atUser(row, index, 'roles', problem)];
      }),
    ];
  }

  private ofMembers(): SplitIssue[] {
    const { file, rows, issues } = this.members;
    return [
      ...issues,
      ...(rows ?? []).flatMap((row, index) =>
        UserSplitBlockers.bySchema(file, MemberDef.state, row, index),
      ),
    ];
  }

  private orphans(): SplitIssue[] {
    const people = new Set(this.users.rows?.map(({ uuid }) => uuid));
    return (this.members.rows ?? []).flatMap((row, index) =>
      people.has(row.uuid)
        ? []
        : [
            {
              file: this.members.file,
              record: UserSplitFile.nameOf(row, index),
              field: 'uuid',
              problem: 'участник без человека',
            },
          ],
    );
  }

  private atUser(
    row: SplitRow,
    index: number,
    field: string,
    problem: string,
  ): SplitIssue {
    const record = UserSplitFile.nameOf(row, index);
    return { file: this.users.file, record, field, problem };
  }

  private static isNew(rows: readonly SplitRow[] | undefined): boolean {
    return (
      rows?.every((row) => UserSplitBlockers.kindOf(row) === 'new') ?? false
    );
  }

  /** `admin` не писала в прод ни одна версия: чьи это права, перенос не гадает. */
  private static kindOf(row: SplitRow): Kind {
    if ('admin' in row) return 'mixed';
    if (OldUserRecord.is(row)) return 'old';
    return 'directChannel' in row ? 'mixed' : 'new';
  }

  /** Негодные поля записи по схеме `state`; сообщение схемы цитирует значение. */
  private static bySchema(
    file: string,
    schema: v.GenericSchema,
    row: SplitRow,
    index: number,
  ): SplitIssue[] {
    const { issues } = v.safeParse(schema, row);
    const record = UserSplitFile.nameOf(row, index);
    return (issues ?? []).map((issue) => ({
      file,
      record,
      field: v.getDotPath(issue) ?? '(запись)',
      problem: 'не по схеме',
    }));
  }
}
