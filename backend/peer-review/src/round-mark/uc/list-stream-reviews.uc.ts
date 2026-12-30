import {
  ListStreamReviewsUcDef,
  type PeerReviewModuleDef,
  REVIEW_AS_CODES,
  REVIEWS_PER_PAGE,
  REVIEWS_SEARCH_LIMIT,
  type SchoolReviews,
  SchoolReviewsDqs,
} from '@o-scl/domain/peer-review';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { type Caller, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, type Trace, UseCaseFromDef } from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Input = ParsedInputOf<typeof ListStreamReviewsUcDef>;

/** Ментор и студенты потока → сказанное о них в его полисе. */
export class ListStreamReviewsUc extends UseCaseFromDef<
  typeof ListStreamReviewsUcDef,
  PeerReviewDeps,
  undefined,
  Identified,
  SchoolReviews
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(ListStreamReviewsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected override async fetch(
    { streamId, offset }: Input,
    _: undefined,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const read = await this.call(
      GetStreamMembersUcDef,
      { streamId },
      caller,
      trace,
    );
    if (!read.ok) return read;
    const stream = read.value;
    if (stream === undefined) return StreamErrors.NOT_FOUND.err({ streamId });
    // Место ментора занято всегда: о нём пишут все.
    const students = stream.students
      .map(({ userId }) => userId)
      .slice(1 - REVIEWS_SEARCH_LIMIT);
    const said = await this.call(
      ListPersonAnswersUcDef,
      {
        personIds: [stream.mentorId, ...students],
        polisIds: [stream.polisId],
        asCodes: [...REVIEW_AS_CODES],
        limit: REVIEWS_PER_PAGE,
        ...(offset !== undefined && { offset }),
      },
      caller,
      trace,
    );
    if (!said.ok) return said;
    const titles = new Map([[streamId, stream.title]]);
    const skipped = stream.students.length - students.length;
    return ok(new SchoolReviewsDqs(titles).page(said.value, skipped));
  }

  protected async execute(_: Input, { reviews, ...page }: SchoolReviews) {
    return ok({ reviews, ...page });
  }
}
