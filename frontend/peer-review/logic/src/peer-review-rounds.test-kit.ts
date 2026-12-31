import {
  REVIEW_ROUND_OCCASIONS,
  ReviseReviewUcDef,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ListRoundsUcDef,
  RoundErrors,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  ListStreamsUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import {
  CoreErrors,
  type DomainError,
  type InputOf,
  type OutputOf,
  ok,
} from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
  PEER_B,
  refuse,
  STREAM_1,
  STREAM_2,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
  userOf,
} from './peer-review-people.test-kit';
import type { RoundSpec } from './peer-review-rounds.test-kit.types';
import { PeerReviewTestSet } from './peer-review-test-set.test-kit';
import type { MyAnswer } from './shared/review-answer.types';

// Мир тестов отзывов на круге polis: подставной polis помнит сказанное и
// «Готово». Правила настоящего polis — в e2e. Имена и тексты вымышленные.

/** 2 января 2027, 14:00 в Уральске. */
export const CLOSES_AT = Date.UTC(2027, 0, 2, 9);
/** 5 января 2027: день правки и снятия. */
export const TAKEN_BACK_AT = CLOSES_AT + 3 * 86_400_000;
export const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' } as const;

/** Условия открытия экрана человеком. */
export const optionsOf = (uuid: string) =>
  RuntimeKit.options({
    timeZone: PLACE.timeZone,
    subject: {
      uuid,
      hasRole: () => false,
      isSchoolMentor: () => uuid === MENTOR,
      isSchoolOrganizer: () => false,
      isModerator: () => false,
    },
  });

/** Строка спрошенного по номеру: она же ключ `campaignId` в адресе. */
export const askedId = (n: number): string =>
  `00000000-0000-4000-8000-0000000a${String(n).padStart(4, '0')}`;

const TITLES: Readonly<Record<string, string>> = {
  [STREAM_1]: STREAM_TITLE,
  [STREAM_2]: 'JS Core — Поток 2',
};

/** Сервис молчит: отказ на проводе и он же — ответом чтения. */
export const silent = () => refuse(CoreErrors.SERVICE_UNAVAILABLE.make(QUIET));
export const silence = () => CoreErrors.SERVICE_UNAVAILABLE.err(QUIET);
const QUIET = { service: 'questionnaires' };

type Round = RoundSpec & {
  readonly id: string;
  readonly role: 'mentor' | 'subject';
  readonly said: Record<string, string>;
  /** Прежние тексты: человек → слова. */
  readonly before: Record<string, string>;
  finished: boolean;
  closed?: 'all' | 'expired' | 'app';
};

/** Подставной polis с окнами одного человека. */
export class RoundsWorld {
  readonly names = new Map(Object.entries(NAMES));
  readonly titles = new Map(Object.entries(TITLES));
  private readonly rounds: Round[] = [];

  /** Новое окно; что не задано — студент закончил, ментор и двое рядом. */
  add(spec: RoundSpec = {}): string {
    const id = askedId(this.rounds.length + 1);
    this.rounds.push({
      ...{ role: 'subject', finished: false, ...spec },
      ...{ id, said: { ...spec.said }, before: { ...spec.takenBack } },
    });
    return id;
  }

  finish(id: string): void {
    this.roundOf(id).finished = true;
  }

  close(id: string, by: 'all' | 'expired' | 'app'): void {
    this.roundOf(id).closed = by;
  }

  saidIn(id: string): Readonly<Record<string, string>> {
    return this.roundOf(id).said;
  }

  /** Свой реестр — у карточки «На мне»: её хозяин — чужой экран. */
  kit(codes = PeerReviewTestSet.codes()): RuntimeKit {
    const kit = new RuntimeKit(codes);
    kit.ucs
      .answer(GetMyAnswerUcDef, ({ input }) =>
        this.guarded(input as InputOf<typeof GetMyAnswerUcDef>, (round) =>
          ok(this.mine(round.id)),
        ),
      )
      .answer(SaveAnswerUcDef, ({ input }) => {
        const said = input as InputOf<typeof SaveAnswerUcDef>;
        return this.guarded(said, (round) => {
          const refusal = this.refusalOf(round);
          if (refusal) return refusal;
          if (said.personId && said.said && 'words' in said.said) {
            round.said[said.personId] = said.said.words;
          }
          return ok(this.mine(round.id).answer);
        });
      })
      .answer(FinishAnswerUcDef, ({ input }) =>
        this.guarded(input as InputOf<typeof FinishAnswerUcDef>, (round) => {
          if (round.closed && !round.finished) return this.closedOf(round);
          round.finished = true;
          return ok({ roundClosed: !!round.closed, answered: true });
        }),
      )
      .answer(ReviseReviewUcDef, ({ input }) => {
        const { recipientId, text, ...at } = input as InputOf<
          typeof ReviseReviewUcDef
        >;
        return this.guarded(at, (round) => {
          if (!round.finished) return refuse(AnswerErrors.NOT_FINISHED.make());
          const now = round.said[recipientId];
          if (now !== undefined) round.before[recipientId] = now;
          if (text === null) delete round.said[recipientId];
          else round.said[recipientId] = text;
          return ok({ changed: now !== (text ?? undefined) });
        });
      })
      .answer(GetRoundUcDef, ({ input }) => {
        const { roundId } = input as InputOf<typeof GetRoundUcDef>;
        return this.guarded({ askedId: roundId.replace('0b', '0a') }, (round) =>
          ok(this.whole(round)),
        );
      })
      .answer(ListRoundsUcDef, ({ input }) => {
        const { offset = 0, limit = 20 } = input as InputOf<
          typeof ListRoundsUcDef
        >;
        const open = this.rounds.filter(({ closed }) => !closed);
        const items = open.slice(offset, offset + limit).map((round) => ({
          ...this.roundView(round),
          ...{ asked: 2, answered: 0 },
          mine: [
            {
              askedId: round.id,
              ...(round.finished && { finishedAt: CLOSES_AT - 1 }),
            },
          ],
        }));
        const end = offset + items.length;
        return ok({
          ...{ items, total: open.length },
          ...(end < open.length && { next: end }),
        });
      })
      .answer(GetStreamUcDef, ({ input }) => {
        const { streamId } = input as InputOf<typeof GetStreamUcDef>;
        const title = this.titles.get(streamId);
        return title === undefined
          ? refuse(StreamErrors.NOT_FOUND.make({ streamId }))
          : ok(streamOf(streamId, title));
      })
      .answer(ListStreamsUcDef, () =>
        ok([...this.titles].map(([id, title]) => streamOf(id, title))),
      )
      .answer(GetUsersByIdsUcDef, ({ input }) => {
        const { userIds } = input as InputOf<typeof GetUsersByIdsUcDef>;
        return usersFound(
          ...userIds.flatMap((id) => {
            const name = this.names.get(id);
            return name === undefined ? [] : [userOf(id, name)];
          }),
        );
      });
    return kit;
  }

  /** Ответ `getMyAnswer`. */
  mine(id: string): MyAnswer {
    const round = this.roundOf(id);
    const people = this.peopleOf(round);
    const steps = Object.entries(people).flatMap(([part, members]) =>
      members.map(({ personId }) => {
        const words = round.said[personId];
        return {
          ...{ part, personId, question: 'text' },
          ...(words === undefined
            ? { state: 'empty' as const }
            : { state: 'answered' as const, said: { words } }),
        };
      }),
    );
    const isStarted = steps.some(({ state }) => state === 'answered');
    return {
      askedId: id,
      round: this.roundView(round),
      sheet: {
        code: round.role === 'mentor' ? 'mentor' : 'student',
        parts: Object.keys(people).map((code) => ({
          ...{ code, about: 'people' as const },
          questions: [{ code: 'text', text: 'Отзыв', kind: 'words' as const }],
        })),
      },
      people,
      answer: {
        state: round.finished ? 'finished' : isStarted ? 'started' : 'new',
        ...{ picked: {}, steps },
        left: steps.filter(({ state }) => state === 'empty').length,
      },
    };
  }

  /** Ответ `getRound`: сказанное видно, только когда круг закрыт. */
  private whole(round: Round): OutputOf<typeof GetRoundUcDef> {
    const place = { part: 'student', question: 'text' };
    const wordsOf = (all: Readonly<Record<string, string>>) =>
      Object.entries(all).map(([personId, words]) => ({
        ...{ ...place, personId, said: { words } },
      }));
    const view = this.roundView(round);
    const whole = { ...view, sheets: [], asked: 2, answered: 1 };
    if (!round.closed) return whole;
    const answer = {
      ...{ askedId: round.id, personId: SUBJECT, sheet: 'student' },
      ...{ finishedAt: CLOSES_AT - 1, answered: true, people: {} },
      said: wordsOf(round.said),
      previous: wordsOf(round.before).map((one) => ({
        ...{ ...one, until: TAKEN_BACK_AT },
      })),
    };
    return { ...whole, answers: [answer] };
  }

  private roundView(round: Round): MyAnswer['round'] {
    const { completed, left } = REVIEW_ROUND_OCCASIONS;
    const { kind, label } = round.leftBy ? left : completed;
    const { moduleOutcome, leftBy, closed } = round;
    return {
      ...{ roundId: round.id.replace('0a', '0b'), app: SCHOOL_APP },
      ...round.foreign,
      polisId: '00000000-0000-4000-8000-000000000044',
      occasion: {
        ...{ kind, label, key: 'k' },
        ...round.foreign?.occasion,
      },
      refs: {
        streamId: round.streamId ?? STREAM_1,
        subjectId: round.subjectId ?? SUBJECT,
        mentorId: MENTOR,
        subjectOutcome: leftBy ? 'dropped' : 'completed_passed',
        ...(moduleOutcome && { moduleOutcome }),
        ...(leftBy && { leftBy }),
      },
      openedAt: CLOSES_AT - 3 * 86_400_000,
      expiresAt: CLOSES_AT,
      ...(closed && { closed: { by: closed, at: CLOSES_AT } }),
    };
  }

  private peopleOf(round: Round): NonNullable<MyAnswer['people']> {
    const student = { code: 'student', label: 'студент' };
    if (round.role === 'mentor') {
      const personId = round.subjectId ?? SUBJECT;
      return { student: [{ personId, as: student }] };
    }
    const mentor = [
      { personId: MENTOR, as: { code: 'mentor', label: 'ментор' } },
    ];
    if (round.leftBy) return { mentor };
    const as = { code: 'classmate', label: 'соученик' };
    return {
      mentor,
      classmates: [PEER_A, PEER_B].map((personId) => ({ personId, as })),
    };
  }

  private refusalOf(round: Round) {
    if (round.closed) return this.closedOf(round);
    return round.finished ? refuse(AnswerErrors.FINISHED.make()) : undefined;
  }

  private closedOf(round: Round) {
    const by = round.closed ?? 'expired';
    return refuse(RoundErrors.CLOSED.make({ by, closedAt: CLOSES_AT }));
  }

  private guarded<T>(
    { askedId: id }: { askedId: string },
    then: (round: Round) => T,
  ) {
    const round = this.rounds.find((one) => one.id === id);
    return round ? then(round) : refuse(this.notAsked());
  }

  private notAsked(): DomainError {
    return AnswerErrors.NOT_ASKED.make();
  }

  private roundOf(id: string): Round {
    const round = this.rounds.find((one) => one.id === id);
    if (!round) throw new Error(`окна ${id} в мире нет`);
    return round;
  }
}
