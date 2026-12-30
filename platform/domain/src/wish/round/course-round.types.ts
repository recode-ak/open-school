/** Вариант ответа; `withText` — к нему просят уточнение словами. */
export type CourseOption = {
  readonly answer: string;
  readonly answerCode: string;
  readonly withText?: boolean | undefined;
};

type Asks = {
  readonly question: string;
  readonly questionCode: string;
  /** Показан, если на вопрос выше выбран хотя бы один из вариантов. */
  readonly condition?:
    | { readonly questionCode: string; readonly answerCodes: readonly string[] }
    | undefined;
};

/** Вопрос анкеты курса, как он лежит в пуле. */
export type CourseQuestion = Asks &
  (
    | { readonly type: 'text' }
    | {
        readonly type: 'choice';
        readonly multiple: boolean;
        readonly answers: readonly CourseOption[];
      }
  );

/** Из чего строится круг. */
export type CourseRoundAbout = {
  readonly roundId: string;
  /** id строки спрошенного; он же ключ его задачи в polis. */
  readonly askedId: string;
  /** Полис школы. */
  readonly polisId: string;
  readonly personId: string;
  readonly courseId: string;
  /** Вопросы по порядку. */
  readonly questions: readonly CourseQuestion[];
};
