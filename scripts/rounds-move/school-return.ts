import type { WishRepo } from '@o-scl/be-wish';
import {
  CourseRoundDqs,
  type CourseRoundRef,
  WishSelectionDqs,
} from '@o-scl/domain/wish/contract';
import { MovedCheck } from './moved-check';
import type { PolisRounds } from './polis-rounds';
import type {
  MovedFile,
  Refusal,
  ReturnSeen,
  SeenRound,
} from './rounds-move.types';

/** Причину в polis читают все: в ней ни лиц, ни курса. */
const REASON = 'Школа вернулась к прежним отзывам и анкетам';
/** Передышка между записями: polis в это время отвечает людям. */
const PAUSE_MS = 50;

/**
 * Возврат на прежнюю версию: что новая успела завести в polis и что с этим
 * сделать. Прежняя этих кругов не знает: закрыть их после отката некому, а
 * желание, которое ждёт такой круг, решилось бы при следующей выкатке им же.
 *
 * @see ../rounds-move-back.test.ts
 */
export class SchoolReturn {
  constructor(
    private readonly polis: PolisRounds,
    private readonly wishes: WishRepo,
    private readonly file: MovedFile,
  ) {}

  /** Только читает. */
  async seen(): Promise<ReturnSeen> {
    const rounds = await this.rounds();
    const moved = rounds.filter(({ imported }) => imported);
    const fresh = rounds.filter(({ imported }) => !imported);
    const isFresh = new Set(fresh.map(({ roundId }) => roundId));
    const known = new Set(
      [...rounds, ...this.file.rounds].map(({ roundId }) => roundId),
    );
    const going = (await this.polis.progress()).filter(({ roundId }) =>
      isFresh.has(roundId),
    );
    const states = going.flatMap(({ asked }) =>
      asked.map(({ state }) => state),
    );
    const ended = fresh
      .flatMap(({ answers = [] }) => answers)
      .filter(({ finishedAt }) => finishedAt !== undefined);
    const asked = new Map(
      going.map(({ roundId, asked: [first] }) => [roundId, first?.personId]),
    );
    const refs = fresh.flatMap((round) => SchoolReturn.refOf(round, asked));
    const wishes = await this.wishes.findAllByKind('course');
    const lost = wishes.filter((wish) => {
      const roundId = wish.awaitedRoundId();
      return roundId !== undefined && !known.has(roundId);
    });
    return {
      ...{ fresh, moved, lost: lost.map(({ uuid }) => uuid) },
      waiting: wishes.filter((wish) =>
        refs.some((ref) => wish.awaitsRound(ref)),
      ).length,
      touched: await this.touched(moved),
      finished:
        ended.length + states.filter((state) => state === 'finished').length,
      drafts: states.filter((state) => state === 'started').length,
    };
  }

  /** Закрывает новые открытые круги; сколько закрыл. */
  async close(fresh: readonly SeenRound[]): Promise<number> {
    const open = fresh.filter(({ closed }) => !closed);
    for (const { roundId } of open) {
      await this.polis.close(roundId, REASON);
      await Bun.sleep(PAUSE_MS);
    }
    return open.length;
  }

  /**
   * Решает желания по кончившимся новым кругам — и те, где круг не записан.
   * Событий не публикует: писем об этом никто не получит.
   */
  async settle(at: number): Promise<{ abandoned: number; confirmed: number }> {
    const done = { abandoned: 0, confirmed: 0 };
    const outcomes = (await this.rounds())
      .filter(({ imported }) => !imported)
      .flatMap((round) => new CourseRoundDqs(round).outcome() ?? [])
      // Круг в желании не записан — решает последний
      .sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0));
    for (const outcome of outcomes) {
      const wishes = await this.wishes.findAllByKind('course');
      const wish = new WishSelectionDqs(wishes).awaiting(outcome);
      if (!wish) continue;
      const res = wish.settle(outcome, at);
      if (!res.ok) throw new Error(`желание ${wish.uuid}: ${res.error.code}`);
      await this.wishes.save(wish);
      done[outcome.end === 'finished' ? 'confirmed' : 'abandoned']++;
    }
    return done;
  }

  /** По чему круг находит своё желание; спрошенного у открытого знает ход. */
  private static refOf(
    round: SeenRound,
    asked: ReadonlyMap<string, string | undefined>,
  ): readonly CourseRoundRef[] {
    const course = new CourseRoundDqs(round);
    if (!course.isCourseWish()) return [];
    const personId = asked.get(round.roundId) ?? round.answers?.[0]?.personId;
    return personId === undefined ? [] : [course.refOf(personId)];
  }

  /** Каких перенесённых кругов люди касались: файл о них знает не всё. */
  private async touched(
    moved: readonly SeenRound[],
  ): Promise<readonly Refusal[]> {
    if (moved.length === 0) return [];
    const ids = new Set(moved.map(({ roundId }) => roundId));
    const rounds = this.file.rounds.filter(({ roundId }) => ids.has(roundId));
    return (await new MovedCheck(this.polis).run({ rounds })).problems;
  }

  private async rounds(): Promise<readonly SeenRound[]> {
    const found: SeenRound[] = [];
    for (const { roundId } of await this.polis.all()) {
      const round = await this.polis.round(roundId);
      if (round) found.push(round);
    }
    return found;
  }
}
