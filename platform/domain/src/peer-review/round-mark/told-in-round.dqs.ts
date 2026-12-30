import type { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';
import * as v from 'valibot';
import { REVIEW_ROUND_PARTS } from '../round/review-round.const';
import { ReviewRoundRefs } from '../round/review-round-refs';
import type { RoundMissed, RoundTold } from './round-mark.types';

/** Часть круга называет школа; чужой код — круг собран не `ReviewRound`. */
const PartCode = v.picklist(['student', 'mentor', 'classmates']);

/**
 * DQS: круг из polis → кому и что сказать. Только читает. Слов отзыва не берёт: в
 * проекции — кто сказал и кем он приходится адресату. Промолчавшего среди авторов
 * нет: пропуски polis не отдаёт.
 *
 * @see ./told-in-round.dqs.test.ts
 */
export class ToldInRoundDqs {
  constructor(private readonly round: OutputOf<typeof GetRoundUcDef>) {}

  /** Ответы polis отдаёт только у закрытого круга. */
  isClosed(): boolean {
    return this.round.answers !== undefined;
  }

  /** По записи на каждого, о ком сказали. */
  told(): RoundTold[] {
    const { streamId, subjectId, subjectOutcome } = v.parse(
      ReviewRoundRefs,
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

  /**
   * Кто остался без «Готово» в круге, у которого вышел срок. Писал ли — здесь не
   * видно: черновик polis открывает только автору.
   */
  missed(): RoundMissed[] {
    const { refs, closed, answers = [] } = this.round;
    if (closed?.by !== 'expired') return [];
    const { streamId, subjectId } = v.parse(ReviewRoundRefs, refs);
    return answers.flatMap(({ askedId, personId, finishedAt }) =>
      finishedAt === undefined
        ? [{ askedId, personId, closedAt: closed.at, streamId, subjectId }]
        : [],
    );
  }
}
