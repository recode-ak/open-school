import { RoundMarkAr, type RoundMarkState } from '@o-scl/domain/peer-review';
import { expectOk, RepoContract, testUuid } from 'dmg-core/testing';
import type { RoundMarkRepo } from '../round-mark/round-mark.repo';
import { RoundMarkRepoFake } from '../round-mark/round-mark.repo.fake';
import { RoundMarkJsonRepo } from './round-mark.json-repo';

// Контракт хранилища — запись, версия, чтение по id, круги без «сказано».

const [TOLD, REMINDED, NIGHT] = [testUuid(1), testUuid(2), testUuid(3)];
const row = (
  uuid: string,
  marks: Partial<RoundMarkState> = {},
): RoundMarkState => ({
  ...{ uuid, createdAt: 1, updatedAt: 1, version: 0 },
  ...marks,
});

new RepoContract<RoundMarkAr, RoundMarkState, RoundMarkRepo>({
  name: 'RoundMarkJsonRepo',
  real: (path) => new RoundMarkJsonRepo(path),
  fake: () => new RoundMarkRepoFake(),
  sample: (uuid) => expectOk(RoundMarkAr.create(uuid, 1)),
  restore: RoundMarkAr.restore,
  queries: [
    {
      name: 'findUntold',
      rows: [
        row(TOLD, { toldAt: 2, remindedAt: 1 }),
        row(REMINDED, { remindedAt: 1 }),
        row(NIGHT),
      ],
      ask: (repo) => repo.findUntold(),
      expect: [REMINDED, NIGHT],
    },
  ],
}).describe();
