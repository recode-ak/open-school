import {
  CampaignFactsDqs,
  CloseReviewTasksErDef,
  PEER_REVIEW_TASK_KINDS,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Def = typeof CloseReviewTasksErDef;
type Closing = InputOf<typeof CloseTasksUcDef>;

const { mentorReview, subjectReviews } = PEER_REVIEW_TASK_KINDS;

/**
 * Задачи окна отзывов уходят по таблице брифа Т3 Ф6 § 5.3: отзыв ментора окна —
 * «Отзыв о подопечном» решено; отзыв субъекта — «Отзывы после потока» решено,
 * когда написано всем адресатам (`CampaignFactsDqs.myFacts`); возврат
 * студента или его повторная запись в наборе (`enrolled`) — обе задачи его окна
 * «ушёл» отменены. Кампании нет — `ok` без вызова. Отказ модуля задач — ответ
 * реакции (лог); остаток чинит сверка.
 */
export class CloseReviewTasksEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CloseReviewTasksErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const closings =
      event.name === 'peer-review.review.created'
        ? await this.onReview(event.payload)
        : await this.onLeftClosed(event.payload);
    for (const closing of closings) {
      const res = await this.call(CloseTasksUcDef, closing, caller, trace);
      if (!res.ok) return res;
    }
    return ok();
  }

  /** Отзыв записан: задача автора окна, если его отзыв задачу закрывает. */
  private async onReview(review: {
    readonly campaignId: string;
    readonly authorId: string;
  }): Promise<Closing[]> {
    const { campaigns, reviews } = this.resolve;
    const campaign = await campaigns.findById(review.campaignId);
    if (!campaign) return [];
    const key = campaign.uuid;
    const closings: Closing[] = [];
    if (campaign.isMentor(review.authorId)) {
      closings.push({ kind: mentorReview, key, outcome: 'done' });
    }
    if (campaign.isSubject(review.authorId)) {
      const mine = await reviews.findByCampaignAndAuthor(key, review.authorId);
      const facts = new CampaignFactsDqs(campaign, mine).myFacts(
        review.authorId,
        this.now(),
      );
      if (facts && facts.progress.done >= facts.progress.total) {
        closings.push({ kind: subjectReviews, key, outcome: 'done' });
      }
    }
    return closings;
  }

  /**
   * Студент вернулся или снова записался в наборе: обе задачи его окна «ушёл»
   * в этом потоке сняты; окна нет (новая запись) — закрывать нечего.
   */
  private async onLeftClosed(student: {
    readonly userId: string;
    readonly streamId: string;
  }): Promise<Closing[]> {
    const left = await this.resolve.campaigns.findByFate(
      student.streamId,
      student.userId,
      'left',
    );
    if (!left) return [];
    return [mentorReview, subjectReviews].map((kind) => ({
      kind,
      key: left.uuid,
      outcome: 'cancelled' as const,
    }));
  }
}
