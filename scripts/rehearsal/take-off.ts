#!/usr/bin/env bun
/**
 * take-off — последний шаг чистовой репетиции: снимает в пробном polis один
 * перенесённый отзыв, как сделал бы его автор. После этого перенос назад не
 * отменить — отказать должны и `rounds-move back`, и отмена polis.
 *
 * Использование:
 *   bun run scripts/rehearsal/take-off.ts <копия data> --polis http://127.0.0.1:<порт>
 *
 * ⚠️ Портит данные: только копия школы с отметкой о переносе в этот самый
 * пробный polis, иначе отказ до первой записи. Печатает номер круга — ни слов,
 * ни людей. Повтор второго отзыва не снимает. Порядок — `rehearsal.md` работы
 * `2026-12-30-ankety`.
 */
import { resolve } from 'node:path';
import { RoundsMovedMark } from '@o-scl/assembly';
import {
  QuestionnairesModuleDef,
  ReviseAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type Identified, UserCaller } from 'dmg-core';
import { PolisLink } from '../polis-link';
import { PolisRounds } from '../rounds-move/polis-rounds';
import type { CallPolis, SeenRound } from '../rounds-move/rounds-move.types';
import type { ScriptIo } from '../script-io.types';
import { TerminalIo } from '../terminal-io';
import { RehearsalCallLine } from './call-line';
import { CopyDir, LIVE_DIRS } from './copy-dir';
import type { TakeOffPorts } from './rehearsal.types';

const USAGE = `Снять один отзыв: bun run scripts/rehearsal/take-off.ts <копия data> --polis http://127.0.0.1:<порт>
polis — только пробный, не живой`;

/** Снятие одного перенесённого отзыва от имени автора. */
export class ReviewTakeOff {
  private readonly rounds: PolisRounds;

  private constructor(
    private readonly call: CallPolis,
    private readonly io: ScriptIo,
  ) {
    this.rounds = new PolisRounds(call);
  }

  /** Код выхода. Проверки — до первого обращения к polis. */
  static async run(
    args: readonly string[],
    { io, polis, live }: TakeOffPorts,
  ): Promise<number> {
    const [copy = '', flag, polisUrl = '', ...rest] = args;
    const isClear = copy && flag === '--polis' && rest.length === 0;
    if (!isClear || !RehearsalCallLine.isTrial(polisUrl)) {
      io.error(USAGE);
      return 2;
    }
    try {
      const path = resolve(copy);
      const refusal =
        new CopyDir(path, live).refusal() ??
        (await ReviewTakeOff.markRefusal(path, polisUrl));
      if (refusal === undefined) {
        return await new ReviewTakeOff(polis(polisUrl), io).takeOff();
      }
      io.error(`Не снято ничего: ${refusal}`);
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
    }
    return 1;
  }

  /** Отметка называет polis, в который перенесли эту копию: другой не трогаем. */
  private static async markRefusal(
    path: string,
    polisUrl: string,
  ): Promise<string | undefined> {
    const moved = await new RoundsMovedMark(path).read();
    if (!moved) return 'Отметки о переносе нет, начать с переноса и mark';
    return moved.polisUrl === polisUrl
      ? undefined
      : `Переносили в другой polis: ${moved.polisUrl}`;
  }

  private async takeOff(): Promise<number> {
    const reviews = await this.reviews();
    const isRevised = ({ answers = [] }: SeenRound) =>
      answers.some(({ revisedAt }) => revisedAt !== undefined);
    const done = reviews.find(isRevised);
    if (done) {
      this.io.log(`Отзыв уже снят, круг: ${done.roundId}`);
      return 0;
    }
    for (const { roundId, answers = [] } of reviews) {
      for (const { askedId, personId, finishedAt, said } of answers) {
        const [review] = said;
        if (finishedAt === undefined || !review) continue;
        const { part, personId: about, question } = review;
        const place = { part, question, ...(about && { personId: about }) };
        await this.revise({ askedId, ...place }, personId);
        this.io.log(`Снят отзыв, круг: ${roundId}`);
        return 0;
      }
    }
    this.io.error('Перенесённого отзыва в polis нет: снимать нечего');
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
    const input = { ...place, said: null };
    const res = await this.call(ReviseAnswerUcDef, input, author);
    if (!res.ok) throw new Error(`polis, reviseAnswer: ${res.error.code}`);
    if (!res.value.changed) throw new Error('polis: отзыв не снят');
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
  const polis = (url: string): CallPolis =>
    new PolisLink(url, QuestionnairesModuleDef, 'rehearsal').call;
  const ports = { io: new TerminalIo(), polis, live: LIVE_DIRS };
  process.exit(await ReviewTakeOff.run(process.argv.slice(2), ports));
}
