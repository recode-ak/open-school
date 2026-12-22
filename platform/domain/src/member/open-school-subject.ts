import type { UserView } from '@o-scl/domain/user/contract';
import { DirectChannel } from './member/direct-channel';
import type { MemberView } from './member/member.ar';

/** Роль человека в школе сборки: её задаёт список школы, запись её не хранит. */
export type SchoolRole = 'MENTOR' | 'ORGANIZER';

/** Источники субъекта: учётная запись, участник и роли по списку школы. */
export type OpenSchoolSubjectSource = {
  readonly account: UserView;
  /** Нет — записи участника не заводили: ролей платформы нет, личка неизвестна. */
  readonly member?: MemberView | undefined;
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
  readonly directChannel: MemberView['directChannel'];
};

/**
 * Человек в Open School — субъект `Caller` приложения (D-OS-24): собирает
 * ответы о правах и показе из учётной записи, участника и списка школы. Откуда
 * ответ, знает только `of`; мутаций нет. Telegram в нём нет: номер —
 * `user.getTelegramAddresses`, ник — `recognize` резолвера.
 */
export class OpenSchoolSubject {
  private constructor(
    readonly uuid: string,
    private readonly facts: SubjectFacts,
  ) {}

  static of({
    account,
    member,
    school,
  }: OpenSchoolSubjectSource): OpenSchoolSubject {
    return new OpenSchoolSubject(account.uuid, {
      // Прежняя роль `ADMIN` — пока её читает и сам `user`.
      admin:
        account.admin === true || account.roles?.includes('ADMIN') === true,
      author: member?.roles.includes('AUTHOR') ?? false,
      school: [...school],
      name: account.name,
      nameSource: account.nameSource,
      timeZone: account.timeZone,
      directChannel: member?.directChannel,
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
    return !new DirectChannel(this.facts.directChannel).isClosed();
  }

  name(): string {
    return this.facts.name;
  }

  /** Часовой пояс человека; не задан — действует пояс школы. */
  timeZone(): UserView['timeZone'] {
    return this.facts.timeZone;
  }

  /** Признак лички бота; нет — неизвестно, писать можно. */
  directChannel(): MemberView['directChannel'] {
    return this.facts.directChannel;
  }
}
