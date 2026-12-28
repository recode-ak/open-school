import {
  CreateStudentCampaignErDef,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import {
  GetStreamMembersUcDef,
  type StudyEnding,
} from '@o-scl/domain/stream/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { FateWindow } from '../fate-window';

type Def = typeof CreateStudentCampaignErDef;

/**
 * Создание кампании по судьбе студента — сразу, по событию; правило открытия —
 * `FateWindow`, общее с заданием `openMissedWindows`, которое откроет окно, если
 * реакция не смогла. Кампания ключа уже есть или ушедший вернулся — успех без
 * записи; состава потока нет — предупреждение и выход без кампании.
 */
export class CreateStudentCampaignEr extends ReactionFromDef<
  Def,
  PeerReviewDeps
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CreateStudentCampaignErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const window = new FateWindow({
      campaigns: this.resolve.campaigns,
      members: (streamId) =>
        this.call(GetStreamMembersUcDef, { streamId }, caller, trace),
      now: () => this.now(),
    });
    const ending = this.endingOf(event);
    const res = await window.open(ending, uow);
    if (!res.ok) return res;
    if (res.value === 'no_stream') {
      const { streamId: scopeId, userId: subjectId } = ending;
      this.resolve.app.logger.warn(this.def.name, FateWindow.NO_STREAM, {
        scopeId,
        subjectId,
      });
    }
    return ok();
  }

  /** Событие тем же видом, что у чтения `listStudyEndings`. */
  private endingOf({ payload }: ReactionEnvelopeOf<Def>): StudyEnding {
    return 'outcome' in payload
      ? { kind: 'completed', ...payload }
      : { kind: 'abandoned', ...payload };
  }
}
