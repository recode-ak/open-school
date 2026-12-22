import { MemberAr, MemberArDef, type MemberState } from '@o-scl/domain/member';
import { MemoryRepo } from 'dmg-core/testing';
import type { MemberRepo } from './member.repo';

/**
 * Фейк порта `MemberRepo` для тестов UC: запись — память базы, `findByIds` —
 * `where` по uuid, как у `MemberJsonRepo` (сверяет `RepoContract`, D-128).
 */
export class MemberRepoFake
  extends MemoryRepo<MemberAr, MemberState>
  implements MemberRepo
{
  constructor() {
    super(MemberArDef, MemberAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);
  findByIds = async (uuids: readonly string[]) =>
    this.where((s) => uuids.includes(s.uuid));
}
