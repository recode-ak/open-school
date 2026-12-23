import { join, resolve } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { BaseEntityFields } from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import { UsersMoveFile } from './file';
import { UsersMoveRefs } from './refs';
import { UsersMoveSource } from './source';
import { UsersMoveTarget } from './target';
import type {
  MemberRow,
  PriorUser,
  UsersMoveIssue,
  UsersMovePreview,
} from './users-move.types';

const [MemberDef] = MemberModuleDef.aggregates;

/**
 * Участники из прежнего `users.json`: запись каждому человеку, кроме
 * пропускаемых, — без неё сторож группы принял бы его за не писавшего боту.
 * Прежний файл не меняется, поэтому сверка после записи — тот же предпросмотр:
 * собрать заново и сравнить с лежащим.
 */
export class UsersMoveMembers {
  private constructor(readonly dbDir: string) {}

  /** `dbDir` — полным путём или от текущего каталога. */
  static at(dbDir: string): UsersMoveMembers {
    return new UsersMoveMembers(resolve(dbDir));
  }

  /** Только читает; `skips` — uuid, как их ввели. */
  async preview(skips: readonly string[]): Promise<UsersMovePreview> {
    const [source, target] = await Promise.all([
      UsersMoveSource.read(this.dbDir),
      UsersMoveTarget.read(this.dbDir),
    ]);
    const { people } = source;
    const wanted = new Set(skips.map((uuid) => uuid.toLowerCase()));
    const present = [...wanted].filter((uuid) => source.has(uuid));
    const skipped = present.flatMap((uuid) =>
      people.filter((person) => person.uuid.toLowerCase() === uuid),
    );
    const moving = people.filter(({ uuid }) => !wanted.has(uuid.toLowerCase()));
    const twins = UsersMoveMembers.twins(moving);
    const refs = await UsersMoveRefs.find(this.dbDir, [
      ...present,
      ...twins.flat().map(({ uuid }) => uuid),
    ]);
    const members =
      source.issues.length === 0
        ? moving.map(UsersMoveMembers.member)
        : undefined;
    const lying = UsersMoveMembers.lying(target, members);
    return {
      source: source.file,
      skipped: skipped.map((person) => ({
        person,
        refs: refs.count(person.uuid),
        refsExact: refs.issues.length === 0,
      })),
      ...(members && { members }),
      issues: [
        ...source.issues,
        ...UsersMoveMembers.twinIssues(twins, refs),
        // Файл людей не прочёлся — о пропускаемых сказать нечего.
        ...(source.file.rows
          ? UsersMoveMembers.skipIssues(skips, new Set(present), refs)
          : []),
        ...refs.issues,
        ...lying,
      ],
      collected:
        !target.file.missing && members !== undefined && lying.length === 0,
    };
  }

  /**
   * Пишет собранных, если каталог всё ещё тот, что видел предпросмотр (`source` —
   * его файл людей). Иначе не пишет и отдаёт файл, который за это время изменился.
   */
  async write(
    source: UsersMoveFile,
    members: readonly MemberRow[],
  ): Promise<string | undefined> {
    const { now, target } = await this.reread();
    if (!now.sameAs(source)) return source.file;
    if (!target.file.missing) return target.file.file;
    await new JsonFile(join(this.dbDir, DATA_FILES.member)).write(members);
    return undefined;
  }

  /** Записанное — с диска: те ли участники и прежний ли файл людей. */
  async verify(
    source: UsersMoveFile,
    members: readonly MemberRow[],
  ): Promise<UsersMoveIssue[]> {
    const { now, target } = await this.reread();
    const { problem } = target;
    return [
      ...(problem === undefined
        ? target.compare(members)
        : [{ at: target.file.file, problem }]),
      ...(now.sameAs(source)
        ? []
        : [{ at: source.file, problem: 'изменился во время записи' }]),
    ];
  }

  private async reread() {
    const [now, target] = await Promise.all([
      UsersMoveFile.read(this.dbDir, DATA_FILES.user),
      UsersMoveTarget.read(this.dbDir),
    ]);
    return { now, target };
  }

  /** Участник прежней записи: пометки прав не дают, `ADMIN` — `MODERATOR`. */
  private static member(this: void, person: PriorUser): MemberRow {
    const { uuid, createdAt, updatedAt, roles, directChannel } = person;
    return v.parse(MemberDef.state, {
      uuid,
      createdAt,
      updatedAt: updatedAt ?? createdAt,
      version: 0,
      roles: [
        ...(roles.includes('ADMIN') ? ['MODERATOR'] : []),
        ...(roles.includes('AUTHOR') ? ['AUTHOR'] : []),
      ],
      ...(directChannel && { directChannel }),
    });
  }

  /** Люди одного номера Telegram, где их больше одного: сервис их не примет. */
  private static twins(people: readonly PriorUser[]): PriorUser[][] {
    const byNumber = Map.groupBy(people, ({ telegramId }) => telegramId);
    return [...byNumber.values()].filter((same) => same.length > 1);
  }

  private static twinIssues(
    twins: readonly (readonly PriorUser[])[],
    refs: UsersMoveRefs,
  ): UsersMoveIssue[] {
    const least = refs.issues.length === 0 ? '' : 'не меньше ';
    return twins.flatMap((same) =>
      same.map((person) => {
        const others = same.filter((other) => other !== person);
        return {
          at: `${DATA_FILES.user}: ${person.uuid}`,
          problem: `номер Telegram тот же, что у ${others.map(({ uuid }) => uuid).join(', ')}; ссылок на запись — ${least}${refs.count(person.uuid)}`,
        };
      }),
    );
  }

  private static skipIssues(
    skips: readonly string[],
    present: ReadonlySet<string>,
    refs: UsersMoveRefs,
  ): UsersMoveIssue[] {
    const unknown = skips.flatMap((uuid, index) => {
      // Не uuid — может быть чем угодно, хоть именем: называется место.
      if (!v.is(BaseEntityFields.uuid, uuid)) {
        return [{ at: `--skip № ${index + 1}`, problem: 'это не uuid' }];
      }
      return present.has(uuid.toLowerCase())
        ? []
        : [{ at: `--skip ${uuid}`, problem: 'такой записи нет' }];
    });
    const referred = [...present].flatMap((uuid) => {
      const files = refs.in(uuid);
      if (files.length === 0) return [];
      const where = files.map(([file, times]) => `${file} — ${times}`);
      return [
        {
          at: `--skip ${uuid}`,
          problem: `на него ссылаются: ${where.join(', ')}; убери его из --skip: переедет как все, с ролью`,
        },
      ];
    });
    return [...unknown, ...referred];
  }

  /** Помехи лежащего файла; сравнить не с чем — только нечитаемый. */
  private static lying(
    target: UsersMoveTarget,
    members: readonly MemberRow[] | undefined,
  ): UsersMoveIssue[] {
    if (target.file.missing) return [];
    const { problem } = target;
    if (problem !== undefined) {
      return [
        {
          at: target.file.file,
          problem: `уже лежит и не читается: ${problem}`,
        },
      ];
    }
    return members === undefined ? [] : target.compare(members);
  }
}
