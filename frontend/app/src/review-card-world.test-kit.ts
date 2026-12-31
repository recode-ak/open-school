import {
  ReviewRound,
  type StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  ListPersonAnswersUcDef,
  ListRoundsUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import {
  type AnyUseCaseDef,
  type InputOf,
  type OutputOf,
  ok,
  type Result,
  type UseCaseErrorOf,
} from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import type { ReadPort } from 'dmg-ui';
import type { ReadCall } from 'dmg-ui/testing';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';

type AnswersInput = InputOf<typeof ListPersonAnswersUcDef>;
type Answers = OutputOf<typeof ListPersonAnswersUcDef>;
type Answer = Answers['items'][number];
type RoundsInput = InputOf<typeof ListRoundsUcDef>;
type Rounds = OutputOf<typeof ListRoundsUcDef>;
type Round = Rounds['items'][number];
type RoundInput = ReturnType<ReviewRound['input']>;

/** Круг отзывов теста: о чьей учёбе, кто ведёт и кто что сказал. */
export type ReviewedStudy = {
  readonly streamId: string;
  readonly subjectId: string;
  readonly mentorId: string;
  readonly classmateIds?: readonly string[];
  readonly outcome?: StudentOutcome;
  /** Конец учёбы; нет — вместе с концом круга. */
  readonly settledAt?: number;
  /** Конец круга; нет — ещё открыт. */
  readonly closedAt?: number;
  /** Кто закончил отвечать и о ком что сказал: автор → адресат → слова. */
  readonly said?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** Кто чьи отзывы снял после закрытия, через минуту: автор → адресаты. */
  readonly takenBack?: Readonly<Record<string, readonly string[]>>;
  /** Ответы персональные: круг с такой меткой — не отзывы. */
  readonly personal?: true;
  /** Чей круг; нет — школы. */
  readonly app?: string;
};

type Held = {
  readonly study: ReviewedStudy;
  readonly input: RoundInput;
  readonly openedAt: number;
};

/** Первый круг теста открыт в этот миг, каждый следующий — позже. */
const OPENED = Date.UTC(2026, 10, 20, 10);
const PAGE = 20;

/**
 * polis в тестах экранов отзывов: круги собирает настоящий `ReviewRound`, а
 * `listPersonAnswers` и `listRounds` отвечают на них по договору polis — отбор,
 * порядок, страницы. Поэтому перепутанный отбор на экране виден в тесте.
 */
export class ReviewWorldPolis {
  /** Чтения порта `read` по порядку. */
  readonly calls: ReadCall[] = [];
  private readonly held: Held[] = [];

  /** Порт чтения для классов, которым хватает polis. */
  readonly read: ReadPort<{ readonly reads: readonly AnyUseCaseDef[] }> =
    async <U extends AnyUseCaseDef>(uc: U, input: InputOf<U>) => {
      this.calls.push({ uc: uc.name, input });
      const answers: Record<string, () => unknown> = {
        [ListPersonAnswersUcDef.name]: () =>
          this.listPersonAnswers(input as AnswersInput),
        [ListRoundsUcDef.name]: () => this.listRounds(input as RoundsInput),
      };
      const answer = answers[uc.name];
      if (answer === undefined) {
        throw new Error(`ReviewWorldPolis: нет ответа на ${uc.name}`);
      }
      // Ответ собран по имени UC: в таблице его тип стёрт.
      return ok(answer()) as Result<OutputOf<U>, UseCaseErrorOf<U>>;
    };

  with(study: ReviewedStudy): this {
    const n = this.held.length;
    const { outcome = 'completed_passed', closedAt } = study;
    const left = outcome === 'dropped' || outcome === 'never_started';
    const openedAt = OPENED + n;
    const input = new ReviewRound({
      roundId: testUuid(`круг ${n}`),
      askedIds: {
        mentor: testUuid(`круг ${n}, ментор`),
        student: testUuid(`круг ${n}, студент`),
      },
      polisId: streamPolisOf(study.streamId),
      key: {
        scopeId: study.streamId,
        subjectId: study.subjectId,
        fateKind: left ? 'left' : 'completed',
      },
      mentorId: study.mentorId,
      fate: { outcome, participantIds: [...(study.classmateIds ?? [])] },
      settledAt: study.settledAt ?? closedAt ?? openedAt,
    }).input();
    this.held.push({ study, input, openedAt });
    return this;
  }

  /** Отвечает за polis в наборе теста экрана. */
  answerIn({ ucs }: RuntimeKit): void {
    ucs
      .answer(ListPersonAnswersUcDef, ({ input }) =>
        ok(this.listPersonAnswers(input as AnswersInput)),
      )
      .answer(ListRoundsUcDef, ({ input }) =>
        ok(this.listRounds(input as RoundsInput)),
      );
  }

  /** Ответ `listPersonAnswers`: только закрытые круги, новые сверху. */
  listPersonAnswers(input: AnswersInput): Answers {
    const all = [...this.held]
      .sort((a, b) => (b.study.closedAt ?? 0) - (a.study.closedAt ?? 0))
      .flatMap((round) => ReviewWorldPolis.answersOf(round))
      .filter(
        ({ personId, polisId, as }) =>
          input.personIds.includes(personId) &&
          (input.polisIds?.includes(polisId) ?? true) &&
          (input.asCodes === undefined ||
            (as !== undefined && input.asCodes.includes(as.code))),
      );
    return ReviewWorldPolis.page(all, input);
  }

  /** Ответ `listRounds`: по отбору школы — приложение, полис, спрошенный, открыт ли. */
  listRounds(input: RoundsInput): Rounds {
    const all = [...this.held]
      .reverse()
      .filter(
        ({ study, input: { polisId, asked } }) =>
          (input.app === undefined ||
            input.app === (study.app ?? SCHOOL_APP)) &&
          (input.polisIds?.includes(polisId) ?? true) &&
          (input.askedPersonId === undefined ||
            asked.some(({ personId }) => personId === input.askedPersonId)) &&
          (input.open === undefined ||
            input.open === (study.closedAt === undefined)),
      )
      .map((round) => ReviewWorldPolis.rowOf(round, input.askedPersonId));
    return ReviewWorldPolis.page(all, input);
  }

  private static page<T>(
    all: readonly T[],
    { offset = 0, limit = PAGE }: { offset?: number; limit?: number },
  ) {
    const items = all.slice(offset, offset + limit);
    const next = offset + items.length;
    return {
      items,
      total: all.length,
      ...(items.length > 0 && next < all.length ? { next } : {}),
    };
  }

  private static answersOf({ study, input }: Held): Answer[] {
    const { closedAt, said = {}, takenBack = {}, personal } = study;
    if (closedAt === undefined) return [];
    const pairs = input.asked.flatMap((asked) =>
      Object.entries(asked.people ?? {}).flatMap(([part, people]) =>
        people.map((person) => ({ asked, part, person })),
      ),
    );
    return pairs.flatMap(({ asked, part, person }) => {
      const words = said[asked.personId]?.[person.personId];
      if (words === undefined) return [];
      const isTakenBack = takenBack[asked.personId]?.includes(person.personId);
      const about = pairs.filter(
        (pair) => pair.person.personId === person.personId,
      );
      const { roundId, polisId, occasion, refs = {} } = input;
      return [
        {
          ...{ roundId, polisId, occasion, refs, closedAt },
          ...(personal && { personal }),
          ...{ askedId: asked.askedId, author: { personId: asked.personId } },
          ...{ personId: person.personId, as: person.as },
          said: [
            {
              ...{ part, question: 'text', text: 'Отзыв' },
              // Снятый по одному: слов нет, прежние — рядом
              ...(isTakenBack
                ? { previous: [{ words, until: closedAt + 60_000 }] }
                : { words }),
            },
          ],
          finishedAt: closedAt - 60_000,
          asked: about.length,
          answered: about.filter(
            (pair) =>
              said[pair.asked.personId]?.[person.personId] !== undefined,
          ).length,
        },
      ];
    });
  }

  private static rowOf(held: Held, askedPersonId: string | undefined): Round {
    const { study, input, openedAt } = held;
    const { said = {}, closedAt, personal } = study;
    const { roundId, polisId, occasion, refs = {} } = input;
    const answers = ReviewWorldPolis.answersOf(held);
    const aboutIds = new Set(
      input.asked.flatMap(({ people = {} }) =>
        Object.values(people).flatMap((list) =>
          list.map(({ personId }) => personId),
        ),
      ),
    );
    return {
      ...{ roundId, polisId, occasion, refs, openedAt },
      app: study.app ?? SCHOOL_APP,
      ...(personal && { personal }),
      asked: input.asked.length,
      answered: Object.keys(said).length,
      ...(closedAt === undefined
        ? {}
        : {
            closed: { at: closedAt, by: 'expired' },
            about: [...aboutIds].map((personId) => {
              const told = answers.filter((a) => a.personId === personId);
              return {
                personId,
                asked: told[0]?.asked ?? 1,
                answered: told.length,
              };
            }),
          }),
      ...(askedPersonId === undefined
        ? {}
        : {
            mine: input.asked
              .filter(({ personId }) => personId === askedPersonId)
              .map(({ askedId }) => ({ askedId })),
          }),
    };
  }
}
