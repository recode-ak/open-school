import {
  RoundMarkAr,
  RoundMarkArDef,
  type RoundMarkState,
} from '@o-scl/domain/peer-review';
import { MemoryRepo } from 'dmg-core/testing';
import type { RoundMarkRepo } from './round-mark.repo';

/**
 * Фейк порта `RoundMarkRepo` для тестов: запись — память базы, выборка — как у
 * `RoundMarkJsonRepo` (сверяет `RepoContract`).
 */
export class RoundMarkRepoFake
  extends MemoryRepo<RoundMarkAr, RoundMarkState>
  implements RoundMarkRepo
{
  constructor() {
    super(RoundMarkArDef, RoundMarkAr.restore);
  }

  findById = async (roundId: string) => this.restored(roundId);
  findUntold = async () => this.where((s) => s.toldAt === undefined);
  findWaiting = async () => this.where((s) => s.waiting !== undefined);
}
