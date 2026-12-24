import { DATA_FILES, OldUserRecord, USERS_COPY_FILE } from '@o-scl/assembly';
import type { UserView } from '@o-scl/domain/user/contract';
import { BaseEntityFields } from 'dmg-core';
import * as v from 'valibot';
import { UsersMoveRebuild } from './rebuild';
import { UsersMoveRefs } from './refs';
import { UsersMoveReport } from './report';
import type { UsersMoveRows } from './rows';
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
  /** Сверка снимка с копией школы; источник — она сама — сверять не с чем. */
  readonly known?: KnownPeople;
};

/** Люди копии школы, и кого из них нет в снимке сервиса. */
type KnownPeople = {
  readonly count: number;
  readonly missing: readonly string[];
  /** Копия не прочлась (целиком или отчасти) — где и почему. */
  readonly problem?: string;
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
    const [prior, members, copy, taken, target] = await Promise.all([
      source.movedUsers(),
      source.members(),
      source.copy(),
      snapshot === undefined ? undefined : source.snapshot(snapshot),
      this.readTarget(),
    ]);
    const people = taken ?? copy;
    const known = taken && UsersMoveBack.known(copy, taken);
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
    const familiar = [...members.rows, ...people.rows];
    return {
      sources: [prior.file, members.file, people.file],
      ...(built === undefined ? {} : { built, rows: built.rows }),
      refs,
      prior: prior.rows.length,
      people: people.rows.length,
      ...(known === undefined ? {} : { known }),
      issues: [
        ...issues,
        // Негодный снимок уже помеха: кого в нём не хватает, по нему не судят.
        ...(people.issues.length === 0 ? this.cut(known) : []),
        ...(readable ? UsersMoveBack.skipIssues(skips, familiar) : []),
        ...this.lost(built, known),
        ...UsersMoveBack.clashes(built, refs),
        ...target.lying(built?.rows),
      ],
      lies: !target.file.missing,
    };
  }

  report({ built, refs, prior, people, known }: BackPreview): string[] {
    if (built === undefined) return [];
    const { snapshot } = this.call;
    const from =
      snapshot === undefined
        ? `копия школы ${USERS_COPY_FILE}`
        : `снимок сервиса ${snapshot}`;
    const { rows, changed, added, guests, stale, kept, gone, passed } = built;
    return [
      `Люди — ${from}: ${people}`,
      known === undefined
        ? '  в копии нет тех, о ком школа не спрашивала, и правок, которых она не читала: они только в снимке сервиса'
        : UsersMoveBack.checked(known),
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

  /** Кого из копии школы нет в снимке: люди из сервиса не уходят. */
  private static known(
    copy: UsersMoveRows<UserView>,
    snapshot: UsersMoveRows<UserView>,
  ): KnownPeople {
    const [problem] = copy.issues;
    return {
      count: copy.rows.length,
      missing: copy.rows
        .map(({ uuid }) => uuid)
        .filter((uuid) => !snapshot.has(uuid.toLowerCase())),
      ...(problem === undefined
        ? {}
        : { problem: `${problem.at} — ${problem.problem}` }),
    };
  }

  private static checked({ count, missing, problem }: KnownPeople): string {
    if (problem !== undefined) {
      return `  с копией школы не сверен (${problem}): урезан ли он, не видно`;
    }
    return missing.length === 0
      ? `  сверен с копией школы: в нём есть каждый из ${count}`
      : `  сверен с копией школы: нет ${missing.length} из ${count}`;
  }

  /**
   * Урезанный снимок. Не помеха — прежние молча остались бы со старым профилем,
   * а новый без записи участника пропал бы. `--skip` её не снимает: пропустить
   * названных значило бы поверить снимку в остальном.
   */
  private cut(known: KnownPeople | undefined): UsersMoveIssue[] {
    return (known?.missing ?? []).map((uuid) => ({
      at: `${this.call.snapshot}: ${uuid}`,
      problem:
        'нет, а копия школы его знает: источник урезан или старше копии. Сними снимок заново либо возьми копию школы',
    }));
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
  private lost(
    built: UsersMoveRebuild | undefined,
    known: KnownPeople | undefined,
  ): UsersMoveIssue[] {
    const people = this.call.snapshot ?? USERS_COPY_FILE;
    // Кого знает копия, тот уже назван помехой, и пропускать его не надо.
    const named = new Set(known?.missing.map((uuid) => uuid.toLowerCase()));
    return (built?.lost ?? [])
      .filter((uuid) => !named.has(uuid.toLowerCase()))
      .map((uuid) => ({
        at: `${DATA_FILES.member}: ${uuid}`,
        problem: `нет ни в ${people}, ни в ${MOVED_FILE}: возьми другой источник людей; нет нигде — --skip, и он получит новый uuid`,
      }));
  }
}
