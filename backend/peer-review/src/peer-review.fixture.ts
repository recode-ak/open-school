import { ExpiryHours } from '@o-scl/domain/peer-review';
import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { LocalZone } from '@o-scl/kernel';
import type { ModuleDeps } from 'dmg-core/app';
import { ModuleFacades } from 'dmg-core/app';
import { testUuid } from 'dmg-core/testing';
import type { PeerReviewDeps } from './peer-review.module';
import { ReviewRepoFake } from './review/review.repo.fake';
import { ReviewCampaignRepoFake } from './review-campaign/review-campaign.repo.fake';
import { RoundMarkRepoFake } from './round-mark/round-mark.repo.fake';

/** Полис потока, id круга и его строк — как их даёт сборка: из ключей, всегда те же. */
export const polisOf = (streamId: string) => testUuid(`полис ${streamId}`);
export const roundIdsOf: PeerReviewDeps['roundIdsOf'] = ({
  scopeId,
  subjectId,
  fateKind,
}) => {
  const roundId = testUuid(`круг ${scopeId} ${subjectId} ${fateKind}`);
  return { roundId, askedId: (role) => testUuid(`${roundId} ${role}`) };
};

type Given = Partial<Omit<PeerReviewDeps, 'app' | 'facades'>> & {
  readonly app: ModuleDeps['app'];
  /** Дела школы в polis; не нужны тесту — пустые. */
  readonly polis?: AppTasksFake;
  /** Другие модули, которых зовёт операция. */
  readonly facades?: ConstructorParameters<typeof ModuleFacades>[0];
};

/** Зависимости модуля в памяти: тест называет только то, о чём он. */
export function reviewDeps({
  polis = new AppTasksFake(),
  facades = [],
  ...given
}: Given): PeerReviewDeps {
  return {
    campaigns: new ReviewCampaignRepoFake(),
    reviews: new ReviewRepoFake(),
    roundMarks: new RoundMarkRepoFake(),
    taskTurns: new TaskTurnsFake(),
    polisOf,
    roundIdsOf,
    expiryHours: new ExpiryHours(LocalZone.of('Asia/Almaty')),
    roundsMovedAt: async () => undefined,
    pause: async () => {},
    ...given,
    facades: new ModuleFacades([polis.facade, ...facades]),
  };
}
