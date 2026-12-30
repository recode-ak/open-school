import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ListRoundsUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { type Identified, UserCaller } from 'dmg-core';
import type {
  CallPolis,
  ListedRound,
  SeenMine,
  SeenRound,
} from './rounds-move.types';

/** Больше страницы polis не отдаёт. */
const PAGE = 50;

/** Круги школы в polis. Чего не прочитал — исключение: «нет» это не то же. */
export class PolisRounds {
  constructor(private readonly call: CallPolis) {}

  /** Круга нет — `undefined`. */
  async round(roundId: string): Promise<SeenRound | undefined> {
    const res = await this.call(GetRoundUcDef, { roundId });
    if (res.ok) return res.value;
    const { code } = res.error;
    if (code === RoundErrors.NOT_FOUND.code) return undefined;
    throw new Error(`polis, getRound: ${code}`);
  }

  /** Ответ глазами спрошенного: черновик не видит больше никто. */
  async mine(askedId: string, personId: string): Promise<SeenMine | undefined> {
    const person = new UserCaller<Identified>({ uuid: personId });
    const res = await this.call(GetMyAnswerUcDef, { askedId }, person);
    if (res.ok) return res.value;
    const { code } = res.error;
    if (code === AnswerErrors.NOT_ASKED.code) return undefined;
    throw new Error(`polis, getMyAnswer: ${code}`);
  }

  /** Все круги, которые открыла школа. */
  async all(): Promise<readonly ListedRound[]> {
    const found: ListedRound[] = [];
    for (;;) {
      const page = { app: SCHOOL_APP, limit: PAGE, offset: found.length };
      const res = await this.call(ListRoundsUcDef, page);
      if (!res.ok) throw new Error(`polis, listRounds: ${res.error.code}`);
      found.push(...res.value.items);
      if (res.value.next === undefined) return found;
    }
  }
}
