import type { MemberAr } from '@o-scl/domain/member';
import type { Repository } from 'dmg-core/app';

/** Порт репозитория участников: принимает и возвращает Ar (API-03). */
export type MemberRepo = Repository<MemberAr> & {
  findById(uuid: string): Promise<MemberAr | undefined>;

  /** Участники по списку uuid; без записи пропускаются. Порядок не гарантирован. */
  findByIds(uuids: readonly string[]): Promise<MemberAr[]>;
};
