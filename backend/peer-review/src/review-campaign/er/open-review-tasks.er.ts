import {
  OpenReviewTasksErDef,
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
  ReviewCampaignTasks,
} from '@o-scl/domain/peer-review';
import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Def = typeof OpenReviewTasksErDef;

/**
 * Окно отзывов открыто — два `openTasks` громко: «Отзыв о подопечном»
 * ментору окна и «Отзывы после потока» субъекту; конверты —
 * `ReviewCampaignTasks` (те же, что у сверки), ключи — из payload события.
 * Отказ модуля задач — ответ реакции (лог); остаток заведёт сверка.
 */
export class OpenReviewTasksEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(OpenReviewTasksErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const opened = event.payload;
    const items = [
      {
        kind: PEER_REVIEW_TASK_KINDS.mentorReview,
        ...ReviewCampaignTasks.mentorReview(opened),
      },
      {
        kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
        ...ReviewCampaignTasks.subjectReviews(opened),
      },
    ];
    for (const item of items) {
      const res = await this.call(OpenTasksUcDef, item, caller, trace);
      if (!res.ok) return res;
    }
    return ok();
  }
}
