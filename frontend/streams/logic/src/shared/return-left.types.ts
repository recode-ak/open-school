/** Как ушёл: сам, записано «перестал учиться», прочее. */
export type LeftHow = 'self' | 'lapsed' | 'other';

/** «Пройдено из» модуля. */
export type ReturnProgress = {
  readonly completed: number;
  readonly total: number;
};

/** Запись — только сведения об уходе. */
export type LeftRecord = {
  readonly abandonDetails?: { readonly who: 'self' | 'mentor' | 'platform' };
};

/** Как ушёл попросившийся и его прогресс «пройдено из» (нет — не прочитан). */
export type ReturnLeftView = {
  readonly how: LeftHow;
  readonly progress?: ReturnProgress;
};
