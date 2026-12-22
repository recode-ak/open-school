/** Итог предпрогона: стенограмма; `failure` — чем сорвался шаг. */
export type ChatCaseWalk = {
  readonly transcript: string;
  readonly failure?: string;
};
