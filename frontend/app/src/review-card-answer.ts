import {
  ReviewRoundRefs,
  ReviewSaid,
} from '@o-scl/domain/peer-review/contract';
import type { ReviewAnswerCard, ReviewPersonStatus } from '@o-scl/ui';
import * as v from 'valibot';
import type { People } from './people';
import type { OccasionStream, StreamMember } from './review-card.types';
import type { PersonAnswer } from './review-card-answer.types';

/** Карточке хватает имён людей. */
type PeopleNames = Pick<People, 'nameOf'>;
type Person = ReviewAnswerCard['author'];

/** Кем адресат приходится автору: коды меток `as` круга отзывов. */
const AS = { student: 'student', classmate: 'classmate' } as const;

/** Статус студента в потоке → статус участника на карточке. */
const MEMBER_STATUSES: Readonly<
  Record<StreamMember['status'], ReviewPersonStatus>
> = {
  enrolled: 'never_started',
  active: 'studying',
  advanced: 'completed_passed',
  not_advanced: 'completed_not_passed',
  unfinished: 'completed_not_passed',
  abandoned: 'dropped',
};

/**
 * Карточка отзыва из записи `listPersonAnswers` — одна сборка на все экраны
 * чтения. Роли — из метки `as`; исход учёбы, ментор и её последний день — из
 * `refs` круга: они о студенте, чью учёбу обсуждают, он автор или адресат. Статус
 * соученика — из состава потока (`needsMembers`), без состава его нет. `refs` не
 * прочлись — слова всё равно видны, без статуса и ментора.
 *
 * @see ./review-card-answer.test.ts
 */
export class ReviewCardOfAnswer {
  private readonly study: v.InferOutput<typeof ReviewRoundRefs> | undefined;

  /** `viewerId` — кто смотрит карточку; гость — нет. */
  constructor(
    private readonly answer: PersonAnswer,
    private readonly viewerId?: string,
  ) {
    const refs = v.safeParse(ReviewRoundRefs, answer.refs);
    this.study = refs.success ? refs.output : undefined;
  }

  /** Адресат — соученик: его статус берётся из состава потока. */
  get needsMembers(): boolean {
    return this.answer.as?.code === AS.classmate;
  }

  /** Люди карточки для одного чтения имён: автор, адресат, ментор потока. */
  get people(): string[] {
    const { author, personId } = this.answer;
    const ids = [author.personId, personId, this.study?.mentorId];
    return [...new Set(ids.filter((id) => id !== undefined))];
  }

  build(
    people: PeopleNames,
    stream: OccasionStream | undefined,
    members: readonly StreamMember[] = [],
  ): ReviewAnswerCard {
    const { answer } = this;
    const { author, personId, as, asked, answered, roundId, askedId } = answer;
    const { text, firstWrittenAt, writtenAt, takenBackAt, past } =
      ReviewSaid.of(answer);
    const isRevised = text !== undefined && past.length > 0;
    const ownWord = this.ownWord();
    const byMentor = as?.code === AS.student;
    const known =
      author.personId === undefined
        ? undefined
        : people.nameOf(author.personId);
    return {
      occasion: this.occasion(people, stream),
      writtenAt: firstWrittenAt,
      ...(isRevised && { revisedAt: writtenAt }),
      ...(takenBackAt !== undefined && { takenBackAt }),
      author: ReviewCardOfAnswer.person(
        known ?? author.name,
        byMentor ? 'mentor' : 'student',
        byMentor ? undefined : this.outcomeOf(author.personId),
      ),
      recipient: ReviewCardOfAnswer.person(
        people.nameOf(personId),
        byMentor || this.needsMembers ? 'student' : 'mentor',
        this.needsMembers
          ? ReviewCardOfAnswer.statusIn(members, personId)
          : this.outcomeOf(personId),
      ),
      ...(text !== undefined && { text }),
      ...(ownWord && { ownWord }),
      address: { roundId, askedId, personId },
      hasPast: past.length > 0 || !!answer.ownWord?.previous?.length,
      isAboutMe: this.viewerId === personId && author.personId !== personId,
      isMine: this.viewerId !== undefined && this.viewerId === author.personId,
      ...{ asked, answered },
    };
  }

  /** Своё слово адресата; у снятого день — снятия. */
  private ownWord(): ReviewAnswerCard['ownWord'] {
    const { ownWord } = this.answer;
    if (!ownWord) return undefined;
    const { text, at, erasedAt, previous = [] } = ownWord;
    return {
      ...(text !== undefined && { text }),
      at: text === undefined ? (erasedAt ?? at) : at,
      isRevised: previous.length > 0,
    };
  }

  /** Срок учёбы: старт потока, если он не позже её последнего дня. */
  private occasion(
    people: PeopleNames,
    stream: OccasionStream | undefined,
  ): ReviewAnswerCard['occasion'] {
    const { study } = this;
    const mentor =
      study === undefined ? undefined : people.nameOf(study.mentorId);
    const settledAt = study?.settledAt;
    const startedBefore =
      stream !== undefined &&
      settledAt !== undefined &&
      stream.startDate <= settledAt;
    return {
      label: this.answer.occasion.label,
      ...(stream === undefined ? {} : { stream: stream.title }),
      ...(mentor === undefined ? {} : { mentor }),
      ...(startedBefore ? { studiedFrom: stream.startDate } : {}),
      ...(settledAt === undefined ? {} : { settledAt }),
    };
  }

  /** Исход есть только у студента, о чьей учёбе круг. */
  private outcomeOf(
    personId: string | undefined,
  ): ReviewPersonStatus | undefined {
    return personId !== undefined && personId === this.study?.subjectId
      ? this.study.subjectOutcome
      : undefined;
  }

  private static statusIn(
    members: readonly StreamMember[],
    personId: string,
  ): ReviewPersonStatus | undefined {
    const member = members.find(({ userId }) => userId === personId);
    if (member === undefined) return undefined;
    return member.neverStarted
      ? 'never_started'
      : MEMBER_STATUSES[member.status];
  }

  private static person(
    name: string | undefined,
    role: Person['role'],
    status: ReviewPersonStatus | undefined,
  ): Person {
    return {
      ...(name === undefined ? {} : { name }),
      role,
      ...(status === undefined ? {} : { status }),
    };
  }
}
