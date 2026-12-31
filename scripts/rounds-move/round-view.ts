import type {
  AskedPerson,
  MovedRound,
  MovedSaid,
  SeenMine,
  SeenRound,
} from './rounds-move.types';

type Said = Omit<MovedSaid, 'at'>;

/** Спрошенный и его ответ. */
type AnswerView = {
  /** Нет — в круге его не спрашивали. */
  readonly asked?: AskedPerson;
  readonly finishedAt?: number | undefined;
  readonly said: readonly Said[];
  /** Дни слов; у черновика polis отдаёт только последний. */
  readonly days: readonly number[];
};

type Head = Pick<
  MovedRound,
  | 'polisId'
  | 'occasion'
  | 'refs'
  | 'personal'
  | 'openedAt'
  | 'expiresAt'
  | 'sheets'
> & { readonly closed?: SeenRound['closed']; readonly count: number };

const HEAD = {
  polisId: 'полис',
  occasion: 'повод',
  refs: 'refs',
  personal: 'персональность',
  openedAt: 'день открытия',
  expiresAt: 'срок',
  sheets: 'листы',
  closed: 'конец',
  count: 'спрошенные',
} as const satisfies Record<keyof Head, string>;

const ANSWER = {
  asked: 'спрошенные',
  finishedAt: '«Готово»',
  said: 'слова',
  days: 'дни слов',
} as const satisfies Record<keyof AnswerView, string>;

/**
 * Перенесённый круг в одном виде — из файла и из polis: так их и сравнивают.
 * День слова — `at ?? finishedAt`, до миллисекунды.
 */
export class RoundView {
  private constructor(
    private readonly head: Head,
    private readonly answers: readonly AnswerView[],
  ) {}

  static ofFile(round: MovedRound): RoundView {
    return new RoundView(
      { ...round, count: round.asked.length },
      round.asked.map(({ task: _, ...asked }) => {
        const answer = round.answers.find(
          ({ askedId }) => askedId === asked.askedId,
        );
        const { said = [], finishedAt } = answer ?? {};
        const days = said.map(({ at }) => at);
        const last = days.length > 0 ? [Math.max(...days)] : [];
        return {
          ...{ asked, finishedAt },
          said: said.map(({ at: _, ...each }) => each),
          days: finishedAt === undefined ? last : days,
        };
      }),
    );
  }

  /** `mines` — ответы тех, кто в файле не закончил: в круге их слов нет. */
  static ofPolis(
    round: MovedRound,
    seen: SeenRound,
    mines: ReadonlyMap<string, SeenMine | undefined>,
  ): RoundView {
    const answers = round.asked.map(({ askedId, personId }): AnswerView => {
      if (mines.has(askedId)) {
        const mine = mines.get(askedId);
        return mine ? RoundView.draftOf(mine, personId) : RoundView.NOBODY;
      }
      const row = seen.answers?.find((each) => each.askedId === askedId);
      if (!row) return RoundView.NOBODY;
      const { sheet, people, wordsOf, finishedAt } = row;
      return {
        asked: { askedId, personId: row.personId, sheet, people, wordsOf },
        finishedAt,
        said: row.said.map(({ at: _, ...each }) => each),
        days: row.said.map(({ at }) => at ?? finishedAt ?? 0),
      };
    });
    return new RoundView({ ...seen, count: seen.asked }, answers);
  }

  /** Сколько сказано на вопросы: у окна это отзывы, у анкеты — ответы. */
  get said(): number {
    return this.answers.reduce((sum, { said }) => sum + said.length, 0);
  }

  /** Чем этот круг не такой: имена полей, без слов людей. */
  differencesFrom(other: RoundView): readonly string[] {
    const head = Object.entries(HEAD).filter(
      ([field]) =>
        !Bun.deepEquals(
          this.head[field as keyof Head],
          other.head[field as keyof Head],
        ),
    );
    const answers = Object.entries(ANSWER).filter(([field]) =>
      this.answers.some(
        (answer, at) =>
          !Bun.deepEquals(
            answer[field as keyof AnswerView],
            other.answers[at]?.[field as keyof AnswerView],
          ),
      ),
    );
    return [...new Set([...head, ...answers].map(([, label]) => label))];
  }

  private static readonly NOBODY: AnswerView = { said: [], days: [] };

  private static draftOf(
    { askedId, sheet, people, wordsOf, answer }: SeenMine,
    personId: string,
  ): AnswerView {
    const { finishedAt, lastSavedAt, steps } = answer;
    return {
      asked: { askedId, personId, sheet: sheet.code, people, wordsOf },
      finishedAt,
      said: steps.flatMap(({ part, personId, question, said }) =>
        said && question
          ? [{ part, ...(personId && { personId }), question, said }]
          : [],
      ),
      days: lastSavedAt === undefined ? [] : [lastSavedAt],
    };
  }
}
