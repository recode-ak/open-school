import { UserAr, UserArDef } from '@o-scl/domain/user';
import {
  JsonFile,
  type StoredRecord,
  VersionConflict,
  VersionedRepository,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { UserFilter, UserRepo, UserSort } from '../user/user.repo';
import { OldUserRecord } from './old-user-record';

/**
 * Схема файла: разбирает только Def агрегата (D-36) — он же дописывает
 * `updatedAt`/`version` legacy-записям (DOM-01).
 */
const Rows = v.array(UserArDef.state);

type Row = v.InferOutput<typeof Rows>[number];

/** Порядок legacy: `<`/`>` по значению поля, `dir` меняет знак. */
function comparator(sort: UserSort): (a: Row, b: Row) => number {
  const sign = sort.endsWith(':asc') ? 1 : -1;
  if (sort.startsWith('name')) {
    return (a, b) => sign * (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  }
  return (a, b) => sign * (a.createdAt - b.createdAt);
}

/**
 * Пользователи в JSON-файле: массив снапшотов. Только хранение — запись
 * разбирает `UserArDef.state`, агрегат восстанавливает `UserAr.restore`.
 * Битая запись — исключение, файл не перезаписывается. Запись — через
 * `JsonFile` (D-118) и под замком: чтение → сверка версии → запись
 * атомарны в процессе.
 *
 * Новая запись с занятым telegramId — гонка двух регистраций, обе не нашли
 * человека, — `VersionConflict` (UoW вернёт `VERSION_CONFLICT`). Лежащую запись
 * с номером не сверяем: у прежних двойников правка должна проходить.
 *
 * Записи прежнего вида (`OldUserRecord`) читаются, но писать рядом с ними нельзя:
 * файл пишется целиком, схема стёрла бы у них роль автора и личку.
 */
export class UserJsonRepo
  extends VersionedRepository<UserAr>
  implements UserRepo
{
  readonly aggregate = UserArDef;

  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(uuid: string): Promise<UserAr | undefined> {
    const row = (await this.rows()).find((r) => r.uuid === uuid);
    return row && UserAr.restore(row);
  }

  async findByTelegramId(telegramId: number): Promise<UserAr | undefined> {
    const row = (await this.rows()).find((r) => r.telegramId === telegramId);
    return row && UserAr.restore(row);
  }

  async findByIds(uuids: string[]): Promise<UserAr[]> {
    const wanted = new Set(uuids);
    return this.where((r) => wanted.has(r.uuid));
  }

  async findAll(filter: UserFilter = {}): Promise<UserAr[]> {
    const rows = await this.matching(filter);
    const limited =
      filter.limit === undefined ? rows : rows.slice(0, filter.limit);
    return limited.map((row) => UserAr.restore(row));
  }

  protected async stored(uuid: string): Promise<StoredRecord | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: UserAr): Promise<void> {
    const raw = await this.file.read();
    const old = OldUserRecord.count(raw);
    if (old > 0) {
      throw new Error(
        `Запись в файл людей отклонена: в нём записей прежнего вида — ${old}, их надо перенести`,
      );
    }
    const rows = UserJsonRepo.parse(raw);
    const row = ar.snapshot();
    if (
      ar.storedVersion === undefined &&
      rows.some((r) => r.telegramId === row.telegramId)
    ) {
      throw new VersionConflict(this.aggregate, ar.uuid);
    }
    const next = rows.filter((r) => r.uuid !== ar.uuid);
    next.push(row);
    await this.file.write(next);
  }

  private async where(match: (row: Row) => boolean): Promise<UserAr[]> {
    return (await this.rows()).filter(match).map((row) => UserAr.restore(row));
  }

  /** Записи по фильтру и в порядке сортировки; лимит применяет вызывающий. */
  private async matching(filter: UserFilter): Promise<Row[]> {
    const { name, sort } = filter;
    let rows = await this.rows();
    if (name !== undefined) {
      const wanted = name.toLowerCase();
      rows = rows.filter((r) => r.name.toLowerCase().includes(wanted));
    }
    if (sort !== undefined) rows.sort(comparator(sort));
    return rows;
  }

  private async rows(): Promise<Row[]> {
    return UserJsonRepo.parse(await this.file.read());
  }

  private static parse(raw: unknown): Row[] {
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
