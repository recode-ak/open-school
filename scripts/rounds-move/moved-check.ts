import type { RoundsMoved } from '@o-scl/assembly';
import type { PolisRounds } from './polis-rounds';
import { RoundView } from './round-view';
import type {
  MovedFile,
  MovedRound,
  Refusal,
  SeenMine,
  SeenRound,
} from './rounds-move.types';

type Numbers = RoundsMoved['numbers'];

/** Что вышло из сверки: чем polis не такой, как файл, и числа по polis. */
type Checked = {
  readonly problems: readonly Refusal[];
  readonly numbers: Numbers;
  /** Кругов с меткой: столько же, сколько анкет. */
  readonly personal: number;
};

/**
 * Сверка файла с polis: каждый круг целиком и нет ли перенесённых сверх файла.
 * Тронутый после переноса круг — тоже расхождение: файл о нём уже не всё знает.
 *
 * @see ../rounds-move-check.test.ts
 */
export class MovedCheck {
  constructor(private readonly polis: PolisRounds) {}

  async run({ rounds }: MovedFile): Promise<Checked> {
    const problems: Refusal[] = [];
    const numbers = { rounds: 0, reviews: 0, questionnaires: 0, answers: 0 };
    let personal = 0;
    for (const round of rounds) {
      const { roundId: id } = round;
      const seen = await this.polis.round(id);
      if (!seen?.imported) {
        const why = seen ? 'id занят новым кругом' : 'в polis его нет';
        problems.push({ id, why });
        continue;
      }
      const mines = await this.minesOf(round);
      const view = RoundView.ofPolis(round, seen, mines);
      const why = [
        ...RoundView.ofFile(round).differencesFrom(view),
        ...MovedCheck.touchesOf(seen),
      ];
      if (why.length > 0) problems.push({ id, why: why.join(', ') });
      numbers.rounds++;
      if (seen.personal) personal++;
      if (seen.refs?.streamId) numbers.reviews += view.said;
      else {
        numbers.questionnaires++;
        numbers.answers += view.said;
      }
    }
    problems.push(...(await this.extra(rounds)));
    return { problems, numbers, personal };
  }

  /** Ответы тех, кто не закончил: и не начатые — в них не должно быть слов. */
  private async minesOf(round: MovedRound) {
    const mines = new Map<string, SeenMine | undefined>();
    for (const { askedId, personId } of round.asked) {
      const answer = round.answers.find((each) => each.askedId === askedId);
      if (answer?.finishedAt !== undefined) continue;
      mines.set(askedId, await this.polis.mine(askedId, personId));
    }
    return mines;
  }

  private async extra(rounds: readonly MovedRound[]): Promise<Refusal[]> {
    const known = new Set(rounds.map(({ roundId }) => roundId));
    const others = (await this.polis.all()).filter(
      ({ roundId }) => !known.has(roundId),
    );
    const found: Refusal[] = [];
    for (const { roundId: id } of others) {
      const seen = await this.polis.round(id);
      if (!seen?.imported) continue;
      found.push({ id, why: 'перенесён, а в файле его нет' });
    }
    return found;
  }

  /** Что люди сделали с кругом после переноса. */
  private static touchesOf({ answers = [], ownWords = [] }: SeenRound) {
    const isTouched = answers.some(
      ({ previous = [], revisedAt, erasedAt }) =>
        previous.length > 0 ||
        revisedAt !== undefined ||
        erasedAt !== undefined,
    );
    return [
      ...(isTouched ? ['ответ тронут'] : []),
      ...(ownWords.length > 0 ? ['есть своё слово'] : []),
    ];
  }
}
