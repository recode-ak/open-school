import type { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { F, type OutputOf } from 'dmg-core';
import * as v from 'valibot';
import {
  REVIEW_ROUND_OCCASIONS,
  REVIEW_ROUND_PARTS,
} from '../round/review-round.const';
import { StudentOutcomeSchema } from '../shared/campaign-fields';
import type { RoundTold } from './round-mark.types';

/** Что из `refs` круга нужно сообщению; кладёт их `ReviewRound`. */
const RoundRefs = v.object({
  streamId: F.uuid('потока'),
  subjectId: F.uuid('студента, о чьей учёбе круг'),
  subjectOutcome: StudentOutcomeSchema,
});

/** Часть круга называет школа; чужой код — круг собран не `ReviewRound`. */
const PartCode = v.picklist(['student', 'mentor', 'classmates']);

/**
 * DQS: круг из polis → кому и что сказать. Только читает. Слов отзыва не берёт: в
 * проекции — кто сказал и кем он приходится адресату. Промолчавшего среди авторов
 * нет: пропуски polis не отдаёт.
 */
export class ToldInRoundDqs {
  constructor(private readonly round: OutputOf<typeof GetRoundUcDef>) {}

  /** Повод — судьба студента, то есть круг открыла эта часть школы. */
  isReview(): boolean {
    const { kind } = this.round.occasion;
    return Object.values(REVIEW_ROUND_OCCASIONS).some((it) => it.kind === kind);
  }

  /** Ответы polis отдаёт только у закрытого круга. */
  isClosed(): boolean {
    return this.round.answers !== undefined;
  }

  /** По записи на каждого, о ком сказали. */
  told(): RoundTold[] {
    const { streamId, subjectId, subjectOutcome } = v.parse(
      RoundRefs,
      this.round.refs,
    );
    const authors = new Map<string, RoundTold['authors']>();
    for (const { personId, said } of this.round.answers ?? []) {
      for (const { part, personId: recipientId } of said) {
        if (recipientId === undefined) continue;
        const { author } = REVIEW_ROUND_PARTS[v.parse(PartCode, part)];
        const known = authors.get(recipientId) ?? [];
        authors.set(recipientId, [...known, { personId, relation: author }]);
      }
    }
    return [...authors].map(([recipientId, by]) => ({
      ...{ recipientId, authors: by },
      ...{ streamId, subjectId, subjectOutcome },
    }));
  }
}
