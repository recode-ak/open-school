import type { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { InputOf } from 'dmg-core';
import {
  REVIEW_QUESTION_CODE,
  REVIEW_ROUND_OCCASIONS,
  REVIEW_ROUND_PARTS,
} from './review-round.const';
import type { ReviewRoundAbout, ReviewRoundRole } from './review-round.types';

type Input = InputOf<typeof OpenRoundUcDef>;
type Asked = Input['asked'][number];
type PartCode = keyof typeof REVIEW_ROUND_PARTS;
/** О ком спрашивают в каждой части листа. */
type People = Partial<Record<PartCode, readonly string[]>>;

/**
 * Круг отзывов о судьбе студента — вход `openRound`: повод, листы и кого о ком
 * спросить. Ментор пишет о студенте; студент — о менторе и соучениках, ушедший —
 * только о менторе (соучеников в его судьбе нет). Не о ком спросить — части в
 * листе нет.
 *
 * @see ./review-round.test.ts
 */
export class ReviewRound {
  constructor(private readonly about: ReviewRoundAbout) {}

  input(): Input {
    const { roundId, polisId, key, mentorId, fate, expiresAt } = this.about;
    const { settledAt } = this.about;
    const { scopeId: streamId, subjectId, fateKind } = key;
    const { kind, label } = REVIEW_ROUND_OCCASIONS[fateKind];
    const { outcome, moduleOutcome, leftBy, participantIds } = fate;
    const ofMentor: People = { student: [subjectId] };
    const ofStudent: People = {
      mentor: [mentorId],
      ...(participantIds.length > 0 && { classmates: participantIds }),
    };
    return {
      roundId,
      polisId,
      occasion: { kind, key: subjectId, label },
      refs: {
        ...{ streamId, subjectId, mentorId, subjectOutcome: outcome },
        ...(moduleOutcome && { moduleOutcome }),
        ...(leftBy && { leftBy }),
        // polis хранит в `refs` только строки; обратно читает `ReviewRoundRefs`
        settledAt: String(settledAt),
      },
      ...(expiresAt !== undefined && { expiresAt }),
      sheets: [
        this.sheet('mentor', ofMentor),
        this.sheet('student', ofStudent),
      ],
      asked: [
        this.asked(
          { role: 'mentor', personId: mentorId, people: ofMentor },
          'Написать отзыв о студенте',
        ),
        this.asked(
          { role: 'student', personId: subjectId, people: ofStudent },
          'Написать отзывы после потока',
        ),
      ],
    };
  }

  private sheet(code: ReviewRoundRole, people: People): Input['sheets'][0] {
    return {
      code,
      parts: ReviewRound.partsOf(people).map(([part]) => ({
        code: part,
        about: 'people',
        questions: [
          {
            code: REVIEW_QUESTION_CODE,
            text: REVIEW_ROUND_PARTS[part].question,
            kind: 'words',
          },
        ],
      })),
    };
  }

  private asked(
    who: {
      readonly role: ReviewRoundRole;
      readonly personId: string;
      readonly people: People;
    },
    text: string,
  ): Asked {
    const { roundId, askedIds, key } = this.about;
    const { scopeId: streamId, subjectId, fateKind } = key;
    const askedId = askedIds[who.role];
    return {
      askedId,
      personId: who.personId,
      sheet: who.role,
      people: Object.fromEntries(
        ReviewRound.partsOf(who.people).map(([part, ids]) => [
          part,
          ids.map((personId) => ({
            personId,
            as: REVIEW_ROUND_PARTS[part].as,
          })),
        ]),
      ),
      task: {
        kind: REVIEW_ROUND_OCCASIONS[fateKind].task,
        text,
        refs: { roundId, askedId, streamId, subjectId },
      },
    };
  }

  /** Части по порядку; `Object.entries` типы ключей теряет. */
  private static partsOf(people: People) {
    return Object.entries(people) as [PartCode, readonly string[]][];
  }
}
