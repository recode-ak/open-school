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

/** Полис потока и id окна — как их даёт сборка: из ключей, всегда те же. */
export const polisOf = (streamId: string) => testUuid(`полис ${streamId}`);
export const windowId: PeerReviewDeps['windowId'] = ({
  scopeId,
  subjectId,
  fateKind,
}) => testUuid(`окно ${scopeId} ${subjectId} ${fateKind}`);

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
    windowId,
    expiryHours: new ExpiryHours(LocalZone.of('Asia/Almaty')),
    roundsMovedAt: () => undefined,
    pause: async () => {},
    ...given,
    facades: new ModuleFacades([polis.facade, ...facades]),
  };
}
