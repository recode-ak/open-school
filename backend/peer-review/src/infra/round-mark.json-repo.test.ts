import { RoundMarkAr, type RoundMarkState } from '@o-scl/domain/peer-review';
import { expectOk, RepoContract } from 'dmg-core/testing';
import type { RoundMarkRepo } from '../round-mark/round-mark.repo';
import { RoundMarkRepoFake } from '../round-mark/round-mark.repo.fake';
import { RoundMarkJsonRepo } from './round-mark.json-repo';

// Своих выборок у отметок нет: контракт хранилища — запись, версия, чтение по id.

new RepoContract<RoundMarkAr, RoundMarkState, RoundMarkRepo>({
  name: 'RoundMarkJsonRepo',
  real: (path) => new RoundMarkJsonRepo(path),
  fake: () => new RoundMarkRepoFake(),
  sample: (uuid) => expectOk(RoundMarkAr.create(uuid, 1)),
  restore: RoundMarkAr.restore,
}).describe();
