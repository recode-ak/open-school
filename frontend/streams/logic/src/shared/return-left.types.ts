/** Как ушёл попросившийся и его прогресс «пройдено из» (нет — не прочитан). */
export type ReturnLeftView = {
  readonly how: 'self' | 'lapsed' | 'other';
  readonly progress?: { readonly completed: number; readonly total: number };
};
