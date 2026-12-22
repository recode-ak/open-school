import type { UserView } from '@o-scl/domain/user/contract';

/** Роль человека в школе сборки: её задаёт список школы, запись её не хранит. */
export type SchoolRole = 'MENTOR' | 'ORGANIZER';

/** Источники субъекта: учётная запись и роли по списку школы. */
export type OpenSchoolSubjectSource = {
  readonly account: UserView;
  readonly school: readonly SchoolRole[];
};

/** Что субъект помнит о человеке: ни номера Telegram, ни ника. */
type SubjectFacts = {
  readonly admin: boolean;
  readonly author: boolean;
  readonly school: readonly SchoolRole[];
  readonly name: string;
  readonly nameSource: UserView['nameSource'];
  readonly timeZone: UserView['timeZone'];
  readonly directChannel: UserView['directChannel'];
};

/**
 * Человек в Open School — субъект `Caller` приложения (D-OS-24): собирает
 * ответы о правах и показе из учётной записи и списка школы. Откуда ответ,
 * знает только `of`; мутаций нет. Telegram в нём нет: номер —
 * `user.getTelegramAddresses`, ник — `recognize` резолвера.
 */
export class OpenSchoolSubject {
  private constructor(
    readonly uuid: string,
    private readonly facts: SubjectFacts,
  ) {}

  static of({ account, school }: OpenSchoolSubjectSource): OpenSchoolSubject {
    const hasRole = (role: 'ADMIN' | 'AUTHOR') =>
      account.roles?.includes(role) ?? false;
    return new OpenSchoolSubject(account.uuid, {
      admin: account.admin === true || hasRole('ADMIN'),
      author: hasRole('AUTHOR'),
      school: [...school],
      name: account.name,
      nameSource: account.nameSource,
      timeZone: account.timeZone,
      directChannel: account.directChannel,
    });
  }

  /** Администратор платформы. */
  isAdmin(): boolean {
    return this.facts.admin;
  }

  /** Автор контента (роль; не путать с автором конкретного модуля). */
  isAuthor(): boolean {
    return this.facts.author;
  }

  /** Ментор школы по списку сборки. */
  isSchoolMentor(): boolean {
    return this.facts.school.includes('MENTOR');
  }

  /** Организатор школы по списку сборки. */
  isSchoolOrganizer(): boolean {
    return this.facts.school.includes('ORGANIZER');
  }

  /** Имя подставлено по умолчанию — человека стоит попросить назвать себя. */
  isNameDefault(): boolean {
    return this.facts.nameSource === 'default';
  }

  /** Можно ли писать в личку бота: неизвестный признак считается `open`. */
  isDirectChannelReachable(): boolean {
    return this.facts.directChannel !== 'blocked';
  }

  name(): string {
    return this.facts.name;
  }

  /** Часовой пояс человека; не задан — действует пояс школы. */
  timeZone(): UserView['timeZone'] {
    return this.facts.timeZone;
  }

  /** Признак лички бота; нет — неизвестно, писать можно. */
  directChannel(): UserView['directChannel'] {
    return this.facts.directChannel;
  }
}
