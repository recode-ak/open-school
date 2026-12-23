import { DATA_FILES, OldUserRecord, USERS_COPY_FILE } from '@o-scl/assembly';
import { BaseEntityFields } from 'dmg-core';
import * as v from 'valibot';
import { UsersMoveRebuild } from './rebuild';
import { UsersMoveRefs } from './refs';
import { UsersMoveReport } from './report';
import { UsersMoveSource } from './source';
import { UsersMoveTarget } from './target';
import type {
  PriorUser,
  UsersMoveCommand,
  UsersMoveIssue,
  UsersMovePreview,
} from './users-move.types';

const { MOVED_FILE } = OldUserRecord;

type BackCall = {
  readonly bot: string;
  readonly snapshot?: string;
  readonly skips: readonly string[];
};

type BackPreview = UsersMovePreview & {
  /** Нет — какой-то исходный файл негоден или неверен служебный бот. */
  readonly built?: UsersMoveRebuild;
  /** Ссылки школы на тех, о ком решает оператор: пропущенные и пары. */
  readonly refs: UsersMoveRefs;
  /** Записей прежнего файла и людей сервиса. */
  readonly prior: number;
  readonly people: number;
};

/**
 * Файл людей для возврата на `v0.31.0`: прежний, новые люди и всё, что люди и
 * модераторы поменяли после переезда. Исходные файлы не меняются, поэтому сверка
 * после записи — тот же предпросмотр.
 */
export class UsersMoveBack implements UsersMoveCommand<BackPreview> {
  readonly target = DATA_FILES.user;
  readonly noun = 'людей прежнего файла';

  constructor(
    private readonly dbDir: string,
    private readonly call: BackCall,
  ) {}

  async preview(): Promise<BackPreview> {
    const { snapshot, skips } = this.call;
    const source = new UsersMoveSource(this.dbDir);
    const [prior, members, people, target] = await Promise.all([
      source.movedUsers(),
      source.members(),
      snapshot === undefined ? source.copy() : source.snapshot(snapshot),
      this.readTarget(),
    ]);
    const issues = [prior, members, people].flatMap((file) => file.issues);
    const readable = issues.length === 0;
    if (readable) issues.push(...this.botIssues(prior.rows));
    const built =
      issues.length === 0
        ? new UsersMoveRebuild(
            { prior, members: members.rows, people: people.rows },
            this.call,
          )
        : undefined;
    const refs = await UsersMoveRefs.find(
      this.dbDir,
      [...(built?.passed ?? []), ...(built?.clashes ?? [])].map(
        ({ uuid }) => uuid,
      ),
    );
    const known = [...members.rows, ...people.rows];
    return {
      sources: [prior.file, members.file, people.file],
      ...(built === undefined ? {} : { built, rows: built.rows }),
      refs,
      prior: prior.rows.length,
      people: people.rows.length,
      issues: [
        ...issues,
        ...(readable ? UsersMoveBack.skipIssues(skips, known) : []),
        ...this.lost(built),
        ...UsersMoveBack.clashes(built, refs),
        ...target.lying(built?.rows),
      ],
      lies: !target.file.missing,
    };
  }

  report({ built, refs, prior, people }: BackPreview): string[] {
    if (built === undefined) return [];
    const { snapshot } = this.call;
    const from =
      snapshot === undefined
        ? `копия школы ${USERS_COPY_FILE}`
        : `снимок сервиса ${snapshot}`;
    const { rows, changed, added, guests, stale, kept, gone, passed } = built;
    return [
      `Люди — ${from}: ${people}`,
      ...(snapshot === undefined
        ? [
            '  в копии нет тех, о ком школа не спрашивала, и правок, которых она не читала: они только в снимке сервиса',
          ]
        : []),
      `Прежних записей: ${prior}`,
      `Служебный бот: ${built.bot} — запись прежняя`,
      ...UsersMoveReport.list(
        'Изменённые',
        changed.map(({ uuid, fields }) => `${uuid}: ${fields.join(', ')}`),
      ),
      ...UsersMoveReport.list('Новые', added),
      ...UsersMoveReport.list(
        'Из новых не участники — гости, личка неизвестна',
        guests,
      ),
      ...UsersMoveReport.list(
        'Среди людей сервиса нет — имя, ник, пояс и номер прежние',
        stale,
      ),
      ...UsersMoveReport.list('Не участники — роли и личка прежние', kept),
      ...UsersMoveReport.list(
        'Ушли — номер Telegram у другого',
        gone.map(({ uuid, to }) => `${uuid}: номер у ${to}`),
      ),
      ...UsersMoveReport.list(
        'Пропущены',
        passed.map((one) => UsersMoveReport.passed(one, refs)),
      ),
      `Записей будет: ${rows.length}`,
      ...UsersMoveReport.holders('Администраторы', rows, 'ADMIN'),
      ...UsersMoveReport.holders('Авторы', rows, 'AUTHOR'),
      UsersMoveReport.channels(rows),
    ];
  }

  async write({ sources, rows = [] }: BackPreview) {
    return (await this.readTarget()).write(sources, rows);
  }

  async verify({ sources, rows = [] }: BackPreview) {
    return (await this.readTarget()).verify(sources, rows);
  }

  private readTarget(): Promise<UsersMoveTarget> {
    return UsersMoveTarget.read(this.dbDir, this.target, MOVED_FILE);
  }

  /** `v0.31.0` без этой записи с ролью `ADMIN` не стартует. */
  private botIssues(prior: readonly PriorUser[]): UsersMoveIssue[] {
    const { bot } = this.call;
    const check = 'проверь BOT_ADMIN_UUID';
    // Не uuid — может быть чем угодно: значение не называется.
    if (!v.is(BaseEntityFields.uuid, bot)) {
      return [{ at: '--bot', problem: `это не uuid: ${check}` }];
    }
    const row = prior.find(
      ({ uuid }) => uuid.toLowerCase() === bot.toLowerCase(),
    );
    if (row?.roles.includes('ADMIN')) return [];
    const problem =
      row === undefined
        ? `такой записи в ${MOVED_FILE} нет`
        : `в ${MOVED_FILE} это не ADMIN, v0.31.0 с ним не стартует`;
    return [{ at: `--bot ${bot}`, problem: `${problem}: ${check}` }];
  }

  private static skipIssues(
    skips: readonly string[],
    known: readonly { readonly uuid: string }[],
  ): UsersMoveIssue[] {
    const uuids = new Set(known.map(({ uuid }) => uuid.toLowerCase()));
    return skips.flatMap((uuid, index) => {
      if (!v.is(BaseEntityFields.uuid, uuid)) {
        return [{ at: `--skip № ${index + 1}`, problem: 'это не uuid' }];
      }
      return uuids.has(uuid.toLowerCase())
        ? []
        : [
            {
              at: `--skip ${uuid}`,
              problem:
                'нет ни среди участников, ни среди людей сервиса: список --skip у back свой',
            },
          ];
    });
  }

  /** Один номер у двоих: у кого в школе есть записи, видно по числу ссылок. */
  private static clashes(
    built: UsersMoveRebuild | undefined,
    refs: UsersMoveRefs,
  ): UsersMoveIssue[] {
    return (built?.clashes ?? []).map(({ uuid, others }) => ({
      at: `Человек ${uuid}`,
      problem: `номер Telegram тот же, что у ${others.join(', ')}; ссылок на запись — ${UsersMoveReport.refs(refs, uuid)}: лишнего — в --skip`,
    }));
  }

  /** Участники, о которых неизвестно ничего: собрать запись не из чего. */
  private lost(built: UsersMoveRebuild | undefined): UsersMoveIssue[] {
    const people = this.call.snapshot ?? USERS_COPY_FILE;
    return (built?.lost ?? []).map((uuid) => ({
      at: `${DATA_FILES.member}: ${uuid}`,
      problem: `нет ни в ${people}, ни в ${MOVED_FILE}: возьми другой источник людей; нет нигде — --skip, и он получит новый uuid`,
    }));
  }
}
