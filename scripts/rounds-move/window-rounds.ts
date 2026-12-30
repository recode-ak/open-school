import { ReviewRound } from '@o-scl/domain/peer-review/contract';
import { RoundDraft } from './round-draft';
import type {
  FateKey,
  Moved,
  MovedAnswer,
  MovedClosed,
  MovedSaid,
  OldReview,
  OldWindow,
  OpenInput,
  Refusal,
  RoundPlaces,
} from './rounds-move.types';

/** В какой части листа лежит отзыв. */
const PART_OF_DIRECTION = {
  ...{ mentor_student: 'student', student_mentor: 'mentor' },
  student_student: 'classmates',
} as const satisfies Record<OldReview['direction'], string>;

const FATE_OF_OUTCOME = {
  ...{ completed_passed: 'completed', completed_not_passed: 'completed' },
  ...{ dropped: 'left', never_started: 'left' },
} as const satisfies Record<
  OldWindow['payload']['subjectOutcome'],
  FateKey['fateKind']
>;

type Records = {
  readonly windows: readonly OldWindow[];
  readonly reviews: readonly OldReview[];
};

/** Отзыв и место, куда он ложится в круге. */
type Placed = { readonly askedId: string; readonly said: MovedSaid };

/**
 * Закрытые окна отзывов — в круги. Автор написал не всем — его ответ закончен
 * днём последнего отзыва; день отзыва — его собственный, как на прежних
 * экранах. Написали обо всех — круг кончили люди, иначе — срок.
 *
 * @see ./window-rounds.test.ts
 */
export class WindowRounds {
  constructor(
    private readonly records: Records,
    private readonly places: RoundPlaces,
    private readonly now: number,
  ) {}

  moved(): Moved {
    const { windows, reviews } = this.records;
    const known = new Set(windows.map(({ uuid }) => uuid));
    const lost = reviews
      .filter(({ campaignId }) => !known.has(campaignId))
      .map(({ uuid: id }) => ({ id, why: 'окна этого отзыва нет' }));
    const each = windows.map((window) => this.roundOf(window));
    return {
      rounds: each.flatMap(({ rounds }) => rounds),
      refusals: [...lost, ...each.flatMap(({ refusals }) => refusals)],
    };
  }

  private roundOf(window: OldWindow): Moved {
    const { uuid: id, createdAt: openedAt, expiresAt } = window;
    if (expiresAt > this.now) {
      return { rounds: [], refusals: [{ id, why: 'окно ещё открыто' }] };
    }
    const input = { ...this.inputOf(window), expiresAt };
    const refusals: Refusal[] = [];
    const placed: Placed[] = [];
    for (const review of this.reviewsOf(window)) {
      const place = WindowRounds.placeOf(review, input);
      if (review.scopeId !== window.scopeId) {
        const why = 'поток отзыва не тот, что у окна';
        refusals.push({ id: review.uuid, why });
      } else if (!place) {
        const why = 'автор или адресат отзыва не из его окна';
        refusals.push({ id: review.uuid, why });
      } else if (
        placed.some((other) => WindowRounds.isSamePlace(other, place))
      ) {
        refusals.push({ id: review.uuid, why: 'второй отзыв о том же' });
      } else placed.push(place);
    }
    const answers = WindowRounds.answersOf(input, placed);
    const closed = WindowRounds.closedOf(input, answers, expiresAt);
    const about = { input, openedAt, closed, answers };
    const draft = new RoundDraft(about, this.now);
    if (draft.issues.length > 0) {
      const why = `polis не примет: ${draft.issues.join(', ')}`;
      refusals.push({ id, why });
    }
    const { round } = draft;
    return { refusals, rounds: refusals.length > 0 ? [] : [{ id, round }] };
  }

  /** Вход строит тот же класс, что у новых кругов. */
  private inputOf(window: OldWindow): OpenInput {
    const { scopeId, subjectId, participants, payload } = window;
    const {
      subjectOutcome: outcome,
      mentorId,
      moduleOutcome,
      leftBy,
    } = payload;
    const key = { scopeId, subjectId, fateKind: FATE_OF_OUTCOME[outcome] };
    const ids = this.places.reviewIds(key);
    return new ReviewRound({
      ...{ roundId: ids.roundId, key, mentorId },
      askedIds: {
        mentor: ids.askedId('mentor'),
        student: ids.askedId('student'),
      },
      polisId: this.places.polisOf(scopeId),
      fate: {
        ...{ outcome, participantIds: [...participants] },
        ...(moduleOutcome && { moduleOutcome }),
        ...(leftBy && { leftBy }),
      },
      // Окно открывалось, когда учёба кончалась: этот день показывала карточка
      settledAt: window.createdAt,
    }).input();
  }

  /** По дню, затем по id: «вторым о том же» всегда назван один и тот же. */
  private reviewsOf({ uuid }: OldWindow): readonly OldReview[] {
    return this.records.reviews
      .filter(({ campaignId }) => campaignId === uuid)
      .toSorted(
        (a, b) => a.createdAt - b.createdAt || (a.uuid < b.uuid ? -1 : 1),
      );
  }

  /** Нет — автора круг не спрашивал или не об этом человеке. */
  private static placeOf(
    { authorId, recipientId, direction, text, createdAt: at }: OldReview,
    { asked }: OpenInput,
  ): Placed | undefined {
    const part = PART_OF_DIRECTION[direction];
    const author = asked.find(
      ({ personId, people = {} }) =>
        personId === authorId &&
        people[part]?.some(({ personId }) => personId === recipientId),
    );
    if (!author) return undefined;
    const said = { words: text };
    return {
      askedId: author.askedId,
      said: { part, personId: recipientId, question: 'text', said, at },
    };
  }

  /** Слова — по листу: часть за частью, человек за человеком, как в polis. */
  private static answersOf(
    { asked }: OpenInput,
    placed: readonly Placed[],
  ): MovedAnswer[] {
    return asked.flatMap(({ askedId, people = {} }) => {
      const said = Object.entries(people).flatMap(([part, about]) =>
        about.flatMap(({ personId }) =>
          placed
            .filter((place) => place.askedId === askedId)
            .map((place) => place.said)
            .filter((it) => it.part === part && it.personId === personId),
        ),
      );
      const finishedAt = Math.max(...said.map(({ at }) => at));
      return said.length > 0 ? [{ askedId, said, finishedAt }] : [];
    });
  }

  private static closedOf(
    { asked }: OpenInput,
    answers: readonly MovedAnswer[],
    expiresAt: number,
  ): MovedClosed {
    const about = asked.flatMap(({ people = {} }) =>
      Object.values(people).flat(),
    ).length;
    const told = answers.flatMap(({ said }) => said).length;
    return told === about
      ? { by: 'all', at: Math.max(...answers.map((it) => it.finishedAt ?? 0)) }
      : { by: 'expired', at: expiresAt };
  }

  private static isSamePlace(a: Placed, b: Placed): boolean {
    return (
      a.askedId === b.askedId &&
      a.said.part === b.said.part &&
      a.said.personId === b.said.personId
    );
  }
}
