import {
  ListPersonReviewsUcDef,
  type PeerReviewModuleDef,
  REVIEW_AS_CODES,
  REVIEWS_PER_PAGE,
  REVIEWS_SEARCH_LIMIT,
  type SchoolReviews,
  SchoolReviewsDqs,
} from '@o-scl/domain/peer-review';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamCardsUcDef } from '@o-scl/domain/stream/contract';
import { type Caller, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, type Trace, UseCaseFromDef } from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Input = ParsedInputOf<typeof ListPersonReviewsUcDef>;

/**
 * Полисы потоков школы → сказанное о человеке в них. Без отбора по полисам
 * ответ собрал бы и чужие компании, поэтому нет потоков — нет и вопроса.
 */
export class ListPersonReviewsUc extends UseCaseFromDef<
  typeof ListPersonReviewsUcDef,
  PeerReviewDeps,
  undefined,
  Identified,
  SchoolReviews
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(ListPersonReviewsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected override async fetch(
    { userId, as, offset }: Input,
    _: undefined,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const cards = await this.call(ListStreamCardsUcDef, {}, caller, trace);
    if (!cards.ok) return cards;
    const streams = cards.value
      .toSorted((a, b) => b.startDate - a.startDate)
      .slice(0, REVIEWS_SEARCH_LIMIT);
    if (streams.length === 0) return ok({ reviews: [], total: 0, skipped: 0 });
    const said = await this.call(
      ListPersonAnswersUcDef,
      {
        personIds: [userId],
        polisIds: streams.map(({ uuid }) => this.resolve.polisOf(uuid)),
        asCodes: as === undefined ? [...REVIEW_AS_CODES] : [as],
        limit: REVIEWS_PER_PAGE,
        ...(offset !== undefined && { offset }),
      },
      caller,
      trace,
    );
    if (!said.ok) return said;
    const titles = new Map(streams.map(({ uuid, title }) => [uuid, title]));
    const skipped = cards.value.length - streams.length;
    return ok(new SchoolReviewsDqs(titles).page(said.value, skipped));
  }

  protected async execute(_: Input, { reviews, ...page }: SchoolReviews) {
    return ok({ reviews, ...page });
  }
}
