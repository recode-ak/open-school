import { DATA_FILES } from '@o-scl/assembly';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { BaseEntityFields } from 'dmg-core';
import * as v from 'valibot';
import { UsersMoveRefs } from './refs';
import { UsersMoveReport } from './report';
import { UsersMoveSource } from './source';
import { UsersMoveTarget } from './target';
import type {
  MemberRow,
  PriorUser,
  UsersMoveCommand,
  UsersMoveIssue,
  UsersMoveMembersPreview,
} from './users-move.types';

const [MemberDef] = MemberModuleDef.aggregates;

/**
 * Участники из прежнего `users.json`: запись каждому человеку, кроме
 * пропускаемых, — без неё сторож группы принял бы его за не писавшего боту.
 * Прежний файл не меняется, поэтому сверка после записи — тот же предпросмотр:
 * собрать заново и сравнить с лежащим.
 */
export class UsersMoveMembers
  implements UsersMoveCommand<UsersMoveMembersPreview>
{
  readonly target = DATA_FILES.member;
  readonly noun = 'участников';

  /** `dbDir` — полным путём; `skips` — uuid, как их ввели. */
  constructor(
    private readonly dbDir: string,
    private readonly skips: readonly string[],
  ) {}

  async preview(): Promise<UsersMoveMembersPreview> {
    const { skips } = this;
    const [source, target] = await Promise.all([
      new UsersMoveSource(this.dbDir).users(),
      this.readTarget(),
    ]);
    const { rows: people } = source;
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
    const rows =
      source.issues.length === 0
        ? moving.map(UsersMoveMembers.member)
        : undefined;
    return {
      sources: [source.file],
      ...(source.file.rows ? { people: source.file.rows.length } : {}),
      skipped: skipped.map((person) => ({
        person,
        refs: refs.count(person.uuid),
        refsExact: refs.issues.length === 0,
      })),
      ...(rows === undefined ? {} : { rows }),
      issues: [
        ...source.issues,
        ...source.refused(),
        ...UsersMoveMembers.twinIssues(twins, refs),
        // Файл людей не прочёлся — о пропускаемых сказать нечего.
        ...(source.file.rows
          ? UsersMoveMembers.skipIssues(skips, new Set(present), refs)
          : []),
        ...refs.issues,
        ...target.lying(rows),
      ],
      lies: !target.file.missing,
    };
  }

  report({ people, skipped, rows }: UsersMoveMembersPreview): string[] {
    return [
      ...(people === undefined ? [] : [`Людей в файле: ${people}`]),
      ...skipped.map(UsersMoveReport.skipped),
      ...(rows === undefined
        ? []
        : [
            `Участников будет: ${rows.length}`,
            ...UsersMoveReport.holders('Модераторы', rows, 'MODERATOR'),
            ...UsersMoveReport.holders('Авторы', rows, 'AUTHOR'),
            UsersMoveReport.channels(rows),
          ]),
    ];
  }

  async write({ sources, rows = [] }: UsersMoveMembersPreview) {
    return (await this.readTarget()).write(sources, rows);
  }

  async verify({ sources, rows = [] }: UsersMoveMembersPreview) {
    return (await this.readTarget()).verify(sources, rows);
  }

  private readTarget(): Promise<UsersMoveTarget> {
    return UsersMoveTarget.read(this.dbDir, this.target, DATA_FILES.user);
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
      directChannel,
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
}
