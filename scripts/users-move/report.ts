import type { MemberRow, UsersMoveSkipped } from './users-move.types';

type Channel = MemberRow['directChannel'];

/** Личка записи — словами оператора. */
const CHANNELS: Readonly<Record<NonNullable<Channel>, string>> = {
  open: 'открыта',
  blocked: 'закрыта',
};

/** Строки отчёта, общие для команд. Имён, ников и номеров в них нет. */
export class UsersMoveReport {
  private constructor() {}

  /** Число и под ним каждый: uuid и, если есть, что с ним. */
  static list(title: string, items: readonly string[]): string[] {
    return [`${title}: ${items.length}`, ...items.map((item) => `  ${item}`)];
  }

  static holders<R extends string>(
    title: string,
    rows: readonly { readonly uuid: string; readonly roles: readonly R[] }[],
    role: R,
  ): string[] {
    return UsersMoveReport.list(
      title,
      rows.filter(({ roles }) => roles.includes(role)).map(({ uuid }) => uuid),
    );
  }

  static channels(rows: readonly { readonly directChannel?: Channel }[]) {
    const count = (channel: Channel) =>
      rows.filter(({ directChannel }) => directChannel === channel).length;
    return `Личка: закрыта — ${count('blocked')}, открыта — ${count('open')}, неизвестна — ${count(undefined)}`;
  }

  static skipped(
    this: void,
    {
      person: { uuid, roles, directChannel },
      refs,
      refsExact,
    }: UsersMoveSkipped,
  ): string {
    const channel = directChannel ? CHANNELS[directChannel] : 'неизвестна';
    return `Пропуск ${uuid}: роли — ${roles.join(', ')}; личка — ${channel}; ссылок — ${refsExact ? '' : 'не меньше '}${refs}`;
  }
}
