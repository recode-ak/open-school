import type { UserView } from '@o-scl/domain/user/contract';
import { UsersMoveFile } from './file';
import type { UsersMoveRows } from './rows';
import type {
  MemberRow,
  PriorRole,
  PriorUser,
  UsersMoveIssue,
} from './users-move.types';

/** Поля, которые после переезда ведёт сервис людей. */
const PROFILE = [
  'name',
  'nameSource',
  'nick',
  'timeZone',
  'telegramId',
] as const satisfies readonly (keyof UserView)[];

type Source = {
  /** Прежний файл, годный целиком. */
  readonly prior: UsersMoveRows<PriorUser>;
  readonly members: readonly MemberRow[];
  readonly people: readonly UserView[];
};

type Options = {
  /** Есть в прежнем файле. */
  readonly bot: string;
  /** О ком не вносить ничего нового. */
  readonly skips: readonly string[];
};

/** Запись `users.json` версии `v0.31.0`: здесь — поля, которые читает сборка. */
type BackRow = PriorUser & Readonly<Record<string, unknown>>;

/** Собранная запись: `live` — о человеке говорит участник или сервис. */
type Entry = { readonly row: BackRow; readonly live: boolean };

/**
 * Записи прежнего файла после жизни на сервисе. Профиль — из людей сервиса, роли
 * и личка — от участника, прочее — прежнее; служебный бот — прежний целиком:
 * `v0.31.0` с такой записью работала. Кого не было, тот добавлен с его uuid:
 * иначе прежняя версия завела бы ему второй.
 */
export class UsersMoveRebuild {
  readonly rows: readonly BackRow[];
  /** uuid служебного бота, как он записан. */
  readonly bot: string;
  readonly changed: { uuid: string; fields: readonly string[] }[] = [];
  readonly added: string[] = [];
  /** Добавленные без записи участника. */
  readonly guests: string[] = [];
  /** Участники прежнего файла, которых среди людей сервиса нет. */
  readonly stale: string[] = [];
  /** Прежние без записи участника. */
  readonly kept: string[] = [];
  /** Прежние, чей номер Telegram теперь у другого: в файле их нет. */
  readonly gone: { uuid: string; to: string }[] = [];
  /** Участники, о которых нет ни прежней записи, ни ответа сервиса. */
  readonly lost: readonly string[];
  /** Один номер у двоих, и кто из них верен, программа не знает. */
  readonly clashes: readonly UsersMoveIssue[];

  private readonly members: ReadonlyMap<string, MemberRow>;
  private readonly people: ReadonlyMap<string, UserView>;

  constructor({ prior, members, people }: Source, { bot, skips }: Options) {
    const skipped = new Set(skips.map((uuid) => uuid.toLowerCase()));
    const taken = <T extends { readonly uuid: string }>(rows: readonly T[]) =>
      new Map(
        rows
          .map((row) => [row.uuid.toLowerCase(), row] as const)
          .filter(([key]) => !skipped.has(key)),
      );
    this.members = taken(members);
    this.people = taken(people);
    const botKey = bot.toLowerCase();
    this.bot =
      prior.rows.find(({ uuid }) => uuid.toLowerCase() === botKey)?.uuid ?? bot;

    const known = new Set(prior.rows.map(({ uuid }) => uuid.toLowerCase()));
    const old = prior.rows.map((person, index) =>
      // Файл годен целиком: сырая запись стоит там же, где разобранная.
      this.renewed(person, prior.file.rows?.[index]),
    );
    const fresh = [...this.people]
      .filter(([key]) => !known.has(key))
      .map(([, user]) => this.fresh(user));
    this.lost = [...this.members]
      .filter(([key]) => !known.has(key) && !this.people.has(key))
      .map(([, { uuid }]) => uuid);

    const entries = this.withoutGone([...old, ...fresh]);
    this.clashes = UsersMoveRebuild.clashesOf(entries);
    this.rows = entries.map(({ row }) => row);
  }

  /** Прежняя запись с тем, что изменилось; ничего — она сама. */
  private renewed(person: PriorUser, raw: unknown): Entry {
    const prior = raw as BackRow;
    const { uuid } = person;
    if (uuid === this.bot) return { row: prior, live: false };
    const key = uuid.toLowerCase();
    const user = this.people.get(key);
    const member = this.members.get(key);
    if (member === undefined) this.kept.push(uuid);
    else if (user === undefined) this.stale.push(uuid);
    const next: Record<string, unknown> = { ...prior };
    const set = (field: string, value: unknown) => {
      if (value === undefined) delete next[field];
      else next[field] = value;
    };
    if (user) for (const field of PROFILE) set(field, user[field]);
    if (member) {
      set('roles', UsersMoveRebuild.roles(person.roles, member));
      set('directChannel', member.directChannel);
    }
    const live = user !== undefined || member !== undefined;
    const fields = UsersMoveFile.differing(prior, next);
    if (fields.length === 0) return { row: prior, live };
    this.changed.push({ uuid, fields });
    return { row: next as BackRow, live };
  }

  /** Человек, которого в прежнем файле не было. */
  private fresh(user: UserView): Entry {
    const { uuid, createdAt } = user;
    const member = this.members.get(uuid.toLowerCase());
    this.added.push(uuid);
    if (member === undefined) this.guests.push(uuid);
    const row = {
      ...user,
      updatedAt: member?.updatedAt ?? createdAt,
      version: 0,
      roles: member ? UsersMoveRebuild.roles(['GUEST'], member) : ['GUEST'],
      ...(member?.directChannel === undefined
        ? {}
        : { directChannel: member.directChannel }),
    } satisfies BackRow;
    return { row, live: true };
  }

  /** Роли платформы — от участника, пометки — прежние; без роли — `GUEST`. */
  private static roles(
    prior: readonly PriorRole[],
    { roles }: MemberRow,
  ): PriorRole[] {
    const held: PriorRole[] = [
      ...(roles.includes('MODERATOR') ? (['ADMIN'] as const) : []),
      ...(roles.includes('AUTHOR') ? (['AUTHOR'] as const) : []),
    ];
    const kept = prior.filter(
      (role) => (role !== 'ADMIN' && role !== 'AUTHOR') || held.includes(role),
    );
    const next = [...kept, ...held.filter((role) => !kept.includes(role))];
    return next.length === 0 ? ['GUEST'] : next;
  }

  /**
   * Прежняя запись, о которой никто ничего не говорит, а её номер у другого, —
   * пропущенный при переезде: по номеру прежняя версия нашла бы его вместо человека.
   */
  private withoutGone(entries: readonly Entry[]): Entry[] {
    const holders = new Map(
      entries
        .filter(({ live }) => live)
        .map(({ row }) => [row.telegramId, row.uuid]),
    );
    return entries.filter(({ row: { uuid, telegramId }, live }) => {
      const to = holders.get(telegramId);
      if (live || uuid === this.bot || to === undefined) return true;
      this.gone.push({ uuid, to });
      return false;
    });
  }

  private static clashesOf(entries: readonly Entry[]): UsersMoveIssue[] {
    const byNumber = Map.groupBy(entries, ({ row }) => row.telegramId);
    return [...byNumber.values()].flatMap((group) =>
      group.length === 1
        ? []
        : group
            .filter(({ live }) => live)
            .map(({ row: { uuid } }) => {
              const others = group
                .map(({ row }) => row.uuid)
                .filter((other) => other !== uuid);
              return {
                at: `Человек ${uuid}`,
                problem: `номер Telegram тот же, что у ${others.join(', ')}: лишнего — в --skip`,
              };
            }),
    );
  }
}
