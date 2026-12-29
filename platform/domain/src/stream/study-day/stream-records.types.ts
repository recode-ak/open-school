import { F } from 'dmg-core';
import * as v from 'valibot';
import type { ListReportsUcDef } from '../../reports/contract';

/** Запись «Отчётности», как её отдаёт polis. */
export type ReportEntry = v.InferOutput<
  typeof ListReportsUcDef.output
>['entries'][number];

/**
 * `shown` — слова видны, `erasing` — ментор попросил стереть, `erased` — слова
 * стёрты.
 */
export const RECORD_STATES = ['shown', 'erasing', 'erased'] as const;

export const ReportLineVo = v.object({
  id: F.uuid('записи в polis'),
  day: F.string('День записи — ГГГГ-ММ-ДД'),
  author: v.optional(
    F.string('Приложение, которое записало; нет — итог дня школы'),
  ),
  state: F.picklist(RECORD_STATES, 'что со словами'),
  text: v.optional(F.string('Слова записи')),
  canErase: F.boolean('Это итог дня школы, и ментор может его стереть'),
});
export type ReportLine = v.InferOutput<typeof ReportLineVo>;

/** Что школа знает о своих записях. */
export type OwnRecords = {
  /** Id записи итога дня этого потока за день. */
  readonly ownId: (day: string) => string;
  /** Дни, чью запись ментор попросил стереть. */
  readonly askedDays: ReadonlySet<string>;
};
