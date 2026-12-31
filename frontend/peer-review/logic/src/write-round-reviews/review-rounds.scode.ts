import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamsUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { PageWindow, People } from '@o-scl/fe-app';
import { ReviewRoundScreenDef, ReviewRoundsScreenDef } from '@o-scl/ui';
import { type DomainError, type OutputOf, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReviewRoundFacts } from '../shared/review-round-facts';
import type { MyRound } from './review-rounds.types';

type Screen = typeof ReviewRoundsScreenDef;
type Read = LoadContext<Screen>['read'];
type Subject = { readonly uuid: string };
type Listed = OutputOf<typeof ListRoundsUcDef>['items'][number];

/** Кругов за одно чтение: больше polis не отдаёт. */
const ROUNDS_AT_ONCE = 50;

/**
 * Код «Моих отзывов»: открытые круги, где человека спрашивают, по пять на
 * странице. Список общий с анкетами курсов, а polis отбирает по одному поводу —
 * отзывы выбирает код, поэтому и листает он.
 *
 * @see ./review-rounds.scode.test.ts
 */
export class ReviewRoundsScreenCode extends ScreenCode<Screen, Subject> {
  /** Карточек на странице: сообщение остаётся в лимите. */
  static readonly PAGE_SIZE = 5;

  override readonly actions: Partial<ActionSteps<Screen, Subject>> = {
    open: {
      done: ({ input }) =>
        ReviewRoundScreenDef.at({ campaignId: input.campaignId }),
    },
    prev: {
      done: ({ data }) => ReviewRoundsScreenDef.at({ page: data.page - 1 }),
    },
    next: {
      done: ({ data }) => ReviewRoundsScreenDef.at({ page: data.page + 1 }),
    },
    mainMenu: { done: () => ReviewRoundsScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<AvailabilityFns<Screen, Subject>> = {
    open: ({ data }) =>
      data.cards.length > 0 ? Availability.yes() : Availability.hidden(),
    prev: ({ data }) =>
      PageWindow.hasPrev(data.page)
        ? Availability.yes()
        : Availability.hidden(),
    next: ({ data }) =>
      PageWindow.hasNext(data.page, data.pages)
        ? Availability.yes()
        : Availability.hidden(),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Screen, Subject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const me = context.subject?.uuid;
    if (me === undefined) throw new Error('reviewHub без субъекта');
    const rounds = await this.myRounds(read, me);
    if (!rounds.ok) return rounds;
    const { rows, page, pages, offset } = PageWindow.of(
      rounds.value,
      params.page,
      ReviewRoundsScreenCode.PAGE_SIZE,
    );
    if (rows.length === 0) return ok({ page, pages, cards: [] });

    const [streams, people] = await Promise.all([
      read(ListStreamsUcDef, {}),
      People.read(read, [
        ...new Set(
          rows
            .filter(({ myRole }) => myRole === 'mentor')
            .map(({ facts }) => facts.refs.subjectId),
        ),
      ]),
    ]);
    if (!streams.ok) return streams;
    if (!people.ok) return people;
    const titles = new Map(
      streams.value.map(({ uuid, title }) => [uuid, title]),
    );

    const cards: DataOf<Screen>['cards'] = [];
    for (const [
      index,
      { askedId, finished, facts, myRole },
    ] of rows.entries()) {
      const { streamId, subjectId } = facts.refs;
      const title = titles.get(streamId);
      if (title === undefined) return StreamErrors.NOT_FOUND.err({ streamId });
      const subjectName =
        myRole === 'mentor' ? people.value.nameOf(subjectId) : undefined;
      const no = offset + index + 1;
      cards.push({
        ...{ campaignId: askedId, no, label: `${no}. ${title}`, title },
        ...facts.cardFor(myRole),
        ...(subjectName !== undefined && { subjectName }),
        finished,
      });
    }
    return ok({ page, pages, cards });
  }

  /** Все мои открытые окна отзывов: список дочитывается до конца. */
  private async myRounds(
    read: Read,
    me: string,
  ): Promise<Result<MyRound[], DomainError>> {
    const found: MyRound[] = [];
    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const listed: Awaited<ReturnType<typeof this.page>> = await this.page(
        read,
        me,
        offset,
      );
      if (!listed.ok) return listed;
      found.push(...listed.value.items.flatMap((one) => this.mineIn(one, me)));
      offset = listed.value.next;
    }
    return ok(found);
  }

  private page(read: Read, askedPersonId: string, offset: number) {
    return read(ListRoundsUcDef, {
      ...{ app: SCHOOL_APP, askedPersonId, open: true },
      ...{ offset, limit: ROUNDS_AT_ONCE },
    });
  }

  private mineIn(round: Listed, me: string): MyRound[] {
    const facts = ReviewRoundFacts.of(round);
    if (!facts) return [];
    const myRole = facts.refs.mentorId === me ? 'mentor' : 'subject';
    return (round.mine ?? []).map(({ askedId, finishedAt }) => ({
      ...{ askedId, facts, myRole },
      finished: finishedAt !== undefined,
    }));
  }
}
