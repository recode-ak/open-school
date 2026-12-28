/** Застрявшее действие: чьё, когда нажали и что о нём сказать. */
export type StuckAct = {
  readonly meta: Record<string, string>;
  readonly at: number;
  readonly text: string;
};
