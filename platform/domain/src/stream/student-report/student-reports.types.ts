import { F } from 'dmg-core';
import * as v from 'valibot';

/** `shown` — слова видны, `erasing` — просьба принята, `erased` — стёрты. */
export const STUDENT_REPORT_STATES = ['shown', 'erasing', 'erased'] as const;

export const StudentReportLineVo = v.object({
  id: F.uuid('записи в polis'),
  goalId: F.uuid('цели учебного проекта в polis'),
  day: F.string('День записи — ГГГГ-ММ-ДД'),
  project: F.string('Имя цели — учебный проект'),
  state: F.picklist(STUDENT_REPORT_STATES, 'что со словами'),
  text: v.optional(F.string('Слова записи; стёрты — нет')),
});
export type StudentReportLine = v.InferOutput<typeof StudentReportLineVo>;

/** Что школа знает о своих записях про студента. */
export type OwnStudentReports = {
  /** Id записи школы об этом студенте по цели и дню. */
  readonly ownId: (goalId: string, day: string) => string;
  /** Записи, которые студент попросил стереть. */
  readonly askedIds: ReadonlySet<string>;
};
