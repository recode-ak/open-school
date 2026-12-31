#!/usr/bin/env bun
/**
 * revise-one — последний шаг чистовой репетиции: пишет в пробном polis новые
 * слова в один перенесённый отзыв, как сделал бы его автор. После этого перенос
 * назад не отменить — отказать должны и `rounds-move back`, и отмена polis.
 *
 * Использование:
 *   bun run scripts/rehearsal/revise-one.ts <копия data> --polis http://127.0.0.1:<порт>
 *
 * ⚠️ Портит данные: только копия школы с отметкой о переносе в этот самый
 * пробный polis, иначе отказ до первой записи. Печатает номер круга — ни слов,
 * ни людей. Повтор второго отзыва не правит. Порядок — `rehearsal.md` работы
 * `2026-12-30-ankety`.
 */
import { ReviseAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { type Identified, UserCaller } from 'dmg-core';
import { PolisRounds } from '../rounds-move/polis-rounds';
import type { CallPolis, SeenRound } from '../rounds-move/rounds-move.types';
import type { ScriptIo } from '../script-io.types';
import type { TrialPorts } from './rehearsal.types';
import { TrialStep } from './trial-step';

const USAGE = `Исправить один отзыв: bun run scripts/rehearsal/revise-one.ts <копия data> --polis http://127.0.0.1:<порт>
polis — только пробный, не живой`;

/** Слова, которые встают вместо прежних: видно, что писала репетиция. */
const WORDS = 'Репетиция переноса: исправленный отзыв.';

/** Правка одного перенесённого отзыва от имени автора. */
export class ReviewReviseOne {
  private readonly rounds: PolisRounds;

  private constructor(
    private readonly call: CallPolis,
    private readonly io: ScriptIo,
  ) {
    this.rounds = new PolisRounds(call);
  }

  /** Код выхода. */
  static run(args: readonly string[], ports: TrialPorts): Promise<number> {
    return new TrialStep(USAGE, 'Не исправлено ничего', ports).run(
      args,
      ({ call }) => new ReviewReviseOne(call, ports.io).reviseOne(),
    );
  }

  private async reviseOne(): Promise<number> {
    const reviews = await this.reviews();
    const isRevised = ({ answers = [] }: SeenRound) =>
      answers.some(({ revisedAt }) => revisedAt !== undefined);
    const done = reviews.find(isRevised);
    if (done) {
      this.io.log(`Отзыв уже исправлен, круг: ${done.roundId}`);
      return 0;
    }
    for (const { roundId, answers = [] } of reviews) {
      for (const { askedId, personId, finishedAt, said } of answers) {
        const [review] = said;
        if (finishedAt === undefined || !review) continue;
        const { part, personId: about, question } = review;
        const place = { part, question, ...(about && { personId: about }) };
        await this.revise({ askedId, ...place }, personId);
        this.io.log(`Исправлен отзыв, круг: ${roundId}`);
        return 0;
      }
    }
    this.io.error('Перенесённого отзыва в polis нет: править нечего');
    return 1;
  }

  private async revise(
    place: {
      readonly askedId: string;
      readonly part: string;
      readonly question: string;
      readonly personId?: string;
    },
    authorId: string,
  ): Promise<void> {
    const author = new UserCaller<Identified>({ uuid: authorId });
    const input = { ...place, said: { words: WORDS } };
    const res = await this.call(ReviseAnswerUcDef, input, author);
    if (!res.ok) throw new Error(`polis, reviseAnswer: ${res.error.code}`);
    if (!res.value.changed) throw new Error('polis: отзыв не исправлен');
  }

  /** Перенесённые круги отзывов: у анкет желающих потока нет. */
  private async reviews(): Promise<readonly SeenRound[]> {
    const found: SeenRound[] = [];
    for (const { roundId } of await this.rounds.all()) {
      const round = await this.rounds.round(roundId);
      if (round?.imported && round.refs?.streamId) found.push(round);
    }
    return found;
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  process.exit(await ReviewReviseOne.run(args, TrialStep.terminalPorts()));
}
