import {
  OwnRounds,
  type PeerReviewModuleDef,
  REVIEW_QUESTION_CODE,
  REVIEW_ROUND_PARTS,
  ReviewRoundRefs,
  ReviewSaid,
  WriteReviewUcDef,
} from '@o-scl/domain/peer-review';
import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
  RoundErrors,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type Caller, err, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { PeerReviewDeps } from '../../peer-review.module';
import { RoundSequels } from '../round-sequels';
import type { SequelRound } from '../round-sequels.types';

type Input = ParsedInputOf<typeof WriteReviewUcDef>;
type Part = keyof typeof REVIEW_ROUND_PARTS;
type Fetched = {
  readonly part: Part;
  /** Первый отзыв: ответ в polis ещё не закончен. */
  readonly isOpening: boolean;
  /** Закрытый круг; нет — ещё идёт: сообщать не о чем. */
  readonly closed?: SequelRound;
  /** Отзыва автора об этом человеке сейчас нет: текст — новый, а не правка. */
  readonly isFirst?: boolean;
};

const PARTS = ['student', 'mentor', 'classmates'] as const satisfies Part[];

/**
 * Написать отзыв или отредактировать его. Первый — о менторе, у ментора о студенте —
 * сразу и заканчивает ответ в polis; остальные ложатся в законченный ответ. Круг
 * закрыт — о новом тексте школа сообщает тому, о ком он; написал впервые — как о
 * новом отзыве.
 *
 * @see ./write-review.uc.test.ts
 */
export class WriteReviewUc extends UseCaseFromDef<
  typeof WriteReviewUcDef,
  PeerReviewDeps,
  object,
  Identified,
  Fetched
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(WriteReviewUcDef, deps, module);
  }

  protected async load() {
    return ok({});
  }

  /**
   * Часть листа, где спросили об этом человеке; чужую строку polis не отдаст. Круг
   * и миг переноса читаем до записи: откажи они после неё, сообщение пропало бы.
   */
  protected override async fetch(
    { askedId, recipientId }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const mine = await this.call(GetMyAnswerUcDef, { askedId }, caller, trace);
    if (!mine.ok) return mine;
    if (!OwnRounds.isReview(mine.value.round)) {
      return AnswerErrors.NOT_ASKED.err();
    }
    const { people, round } = mine.value;
    const part = PARTS.find((code) =>
      people?.[code]?.some(({ personId }) => personId === recipientId),
    );
    if (part === undefined) return AnswerErrors.OFF_PATH.err();
    const { roundId } = round;
    // О соученике до ментора polis откажет сам: ответ не закончен
    const isOpening =
      mine.value.answer.state !== 'finished' && part !== 'classmates';
    if (!round.closed) return ok({ part, isOpening });
    const closed = await this.call(GetRoundUcDef, { roundId }, caller, trace);
    if (!closed.ok) return closed;
    const own = new OwnRounds(await this.resolve.roundsMovedAt());
    const answer = closed.value.answers?.find((it) => it.askedId === askedId);
    const said = answer && ReviewSaid.inRound(answer, recipientId);
    return ok({
      ...{ part, isOpening, isFirst: said === undefined },
      closed: { round: closed.value, isOwn: own.has(closed.value) },
    });
  }

  protected async execute(
    { askedId, recipientId, text }: Input,
    { part, isOpening, closed, isFirst }: Fetched,
    _: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const said = {
      ...{ askedId, part, personId: recipientId },
      question: REVIEW_QUESTION_CODE,
      said: { words: text },
    };
    if (isOpening) {
      const saved = await this.call(SaveAnswerUcDef, said, caller, trace);
      if (saved.ok) {
        const at = { askedId };
        const done = await this.call(FinishAnswerUcDef, at, caller, trace);
        // Не закончен — по сроку пропадёт: человеку отказ, повтор доведёт
        return done.ok ? ok({ changed: true }) : done;
      }
      const { error } = saved;
      // Ответ закончили или круг закрылся, пока мы читали: дальше — путь правки
      const isLate =
        error.code === AnswerErrors.FINISHED.code ||
        error.code === RoundErrors.CLOSED.code;
      if (!isLate) return err(error);
    }
    const res = await this.call(ReviseAnswerUcDef, said, caller, trace);
    if (!res.ok) return res;
    const { changed } = res.value;
    if (!changed || !closed) return ok({ changed });

    const sequels = new RoundSequels({
      deps: this.resolve,
      createUow: () => this.createUow(trace),
    });
    await sequels.tell(closed, [
      {
        ...{
          kind: 'revised',
          recipientId,
          authorId: this.subject(caller).uuid,
        },
        relation: REVIEW_ROUND_PARTS[part].author,
        streamId: v.parse(ReviewRoundRefs, closed.round.refs).streamId,
        ...(isFirst && { isFirst }),
      },
    ]);
    return ok({ changed });
  }
}
