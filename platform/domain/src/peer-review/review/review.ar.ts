import {
  Aggregate,
  AggregateDef,
  type ErrorsOf,
  type EventsOf,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { StudentOutcome } from '../shared/campaign-fields';
import { ReviewErrors } from './review.errors';
import { ReviewEvents } from './review.events';
import { type ReviewDirection, ReviewState } from './review.state';

/**
 * Агрегат без жизненного цикла: отзыв только создаётся и перезаписывается
 * (текст), статуса нет.
 */
export const ReviewArDef = AggregateDef.define({
  name: 'review',
  label: 'Отзыв',
  description:
    'Текстовый отзыв одного участника кампании о другом: пара (кампания, автор, адресат) уникальна, повтор перезаписывает текст.',
  state: ReviewState,
  events: ReviewEvents,
  errors: ReviewErrors,
});

export type ReviewError = ErrorsOf<typeof ReviewArDef>;

/** Вход создания отзыва: направление и снимок исхода автора даёт `ReviewDraftDqs`. */
export type CreateReview = {
  readonly uuid: string;
  readonly campaignId: string;
  /** Скоуп кампании — денормализация для выборок по скоупу. */
  readonly scopeId: string;
  readonly authorId: string;
  readonly direction: ReviewDirection;
  /** Снимок исхода автора-студента; у ментора его нет. */
  readonly authorOutcome?: StudentOutcome;
  readonly recipientId: string;
  readonly text: string;
};

/**
 * Агрегат Review — отзыв участника кампании. Допустимость текста, окна и
 * адресата проверяют правила UC (`ReviewRules`); схема state страхует
 * восстановление из хранилища.
 */
export class ReviewAr extends Aggregate<typeof ReviewArDef> {
  private constructor(
    state: ReviewState,
    events: readonly EventsOf<typeof ReviewArDef>[] = [],
  ) {
    super(ReviewArDef, state, events);
  }

  /** Создаёт отзыв в момент `at`; событие `created` — только здесь. */
  static create(input: CreateReview, at: Timestamp): Result<ReviewAr, never> {
    const state: ReviewState = {
      ...ReviewAr.newState(input.uuid, at),
      scopeId: input.scopeId,
      campaignId: input.campaignId,
      authorId: input.authorId,
      direction: input.direction,
      ...(input.authorOutcome !== undefined
        ? { authorOutcome: input.authorOutcome }
        : {}),
      recipientId: input.recipientId,
      text: input.text,
    };
    return ok(
      new ReviewAr(state, [ReviewEvents.created.make(ReviewAr.ref(state))]),
    );
  }

  /** Восстановление из хранилища — запись разобрана `ReviewArDef.state`. */
  static restore(snapshot: ReviewState): ReviewAr {
    return new ReviewAr(snapshot);
  }

  /**
   * Заменяет текст в момент `at` и выпускает `rewritten`; тот же текст —
   * без изменения и события (окно проверяет UC).
   */
  overwrite(text: string, at: Timestamp): Result<void, never> {
    if (text === this.state.text) return ok();
    return this.change(at, (draft, emit) => {
      draft.text = text;
      emit(ReviewEvents.rewritten.make(ReviewAr.ref(this.state)));
      return ok();
    });
  }

  /** Поля событий отзыва: кто, кому, в каком окне и потоке. */
  private static ref(state: ReviewState) {
    return {
      reviewId: state.uuid,
      campaignId: state.campaignId,
      scopeId: state.scopeId,
      authorId: state.authorId,
      recipientId: state.recipientId,
      direction: state.direction,
    };
  }

  // ── Вопросы ──

  get authorId(): string {
    return this.state.authorId;
  }

  get recipientId(): string {
    return this.state.recipientId;
  }

  get text(): string {
    return this.state.text;
  }
}
