import type { UserView } from '@o-scl/domain/user/contract';
import { DirectChannel } from './member/direct-channel';
import type { MemberView } from './member/member.ar';

/** Роль человека в школе сборки: её задаёт список школы, запись её не хранит. */
export type SchoolRole = 'MENTOR' | 'ORGANIZER';

/** Источники субъекта: учётная запись, участник и роли по списку школы. */
export type OpenSchoolSubjectSource = {
  readonly account: Pick<UserView, 'uuid' | 'name' | 'nameSource' | 'timeZone'>;
  /** Нет — записи участника не заводили: ролей платформы нет, личка неизвестна. */
  readonly member?: MemberView | undefined;
  readonly school: readonly SchoolRole[];
};

/** Что субъект помнит о человеке: ни номера Telegram, ни ника. */
type SubjectFacts = {
  readonly moderator: boolean;
  readonly author: boolean;
  readonly school: readonly SchoolRole[];
  readonly name: string;
  readonly nameSource: UserView['nameSource'];
  readonly timeZone: UserView['timeZone'];
  readonly directChannel: MemberView['directChannel'];
  readonly member: boolean;
};

/**
 * Человек в Open School — субъект `Caller` приложения (D-OS-24): собирает
 * ответы о правах и показе из учётной записи, участника и списка школы. Откуда
 * ответ, знает только `of`; мутаций нет. Telegram в нём нет: номер
 * и ник — в ответах `user`, субъект их не берёт.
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
      moderator: member?.roles.includes('MODERATOR') ?? false,
      author: member?.roles.includes('AUTHOR') ?? false,
      school: [...school],
      name: account.name,
      nameSource: account.nameSource,
      timeZone: account.timeZone,
      directChannel: member?.directChannel,
      member: member !== undefined,
    });
  }

  /**
   * Есть запись участника: человек обращался к боту Open School (блокировка
   * бота — тоже обращение) или получил роль. Нет — его знает только общий
   * сервис людей, например по боту polis.
   */
  isMember(): boolean {
    return this.facts.member;
  }

  /** Модератор Open School: роль участника. */
  isModerator(): boolean {
    return this.facts.moderator;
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
