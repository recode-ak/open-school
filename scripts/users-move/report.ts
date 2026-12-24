import type { UsersMoveRefs } from './refs';
import type {
  MemberRow,
  UsersMovePassed,
  UsersMoveSkipped,
} from './users-move.types';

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
    return `Пропуск ${uuid}: роли — ${roles.join(', ')}; личка — ${UsersMoveReport.channel(directChannel)}; ссылок — ${refsExact ? '' : 'не меньше '}${refs}`;
  }

  /** Пропущенный при обратной сборке — чем для него это кончится. */
  static passed(passed: UsersMovePassed, refs: UsersMoveRefs): string {
    const { uuid } = passed;
    switch (passed.fate) {
      case 'bot':
        return `${uuid}: служебный бот, запись и так прежняя`;
      case 'prior': {
        const { roles, directChannel } = passed.person;
        const withheld = passed.withheld.join(', ') || 'ничего, перемен нет';
        return `${uuid}: запись прежняя, роли — ${roles.join(', ')}, личка — ${UsersMoveReport.channel(directChannel)}; не внесено: ${withheld}`;
      }
      case 'absent': {
        const { holder, roles } = passed;
        const next = holder
          ? `его номер Telegram у ${holder}`
          : 'напишет боту — получит новый uuid';
        return `${uuid}: в файле не будет, ${next}; пропадут роли — ${roles.join(', ') || 'нет'}, ссылок на него — ${UsersMoveReport.refs(refs, uuid)}`;
      }
    }
  }

  /**
   * Число ссылок школы на человека и в каких каталогах: `conversations` — лишь
   * беседа с ботом, а не учёба. Какой-то файл не прочёлся — не меньше.
   */
  static refs(refs: UsersMoveRefs, uuid: string): string {
    const least = refs.issues.length === 0 ? '' : 'не меньше ';
    const dirs = Map.groupBy(refs.in(uuid), ([file]) => file.split('/')[0]);
    const places = [...dirs].map(
      ([dir, files]) =>
        `${dir} — ${files.reduce((sum, [, times]) => sum + times, 0)}`,
    );
    const where = places.length === 0 ? '' : ` (${places.join(', ')})`;
    return `${least}${refs.count(uuid)}${where}`;
  }

  private static channel(channel: Channel): string {
    return channel ? CHANNELS[channel] : 'неизвестна';
  }
}
