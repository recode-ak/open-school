import { F } from 'dmg-core';
import * as v from 'valibot';
import type { ListReportsUcDef } from '../../reports/contract';

/** Запись «Отчётности», как её отдаёт polis. */
export type ReportEntry = v.InferOutput<
  typeof ListReportsUcDef.output
>['entries'][number];

/** Виды записей отчётности, которые школа умеет показать. */
export const RECORD_KINDS = ['report', 'task', 'work'] as const;

/**
 * `shown` — слова видны, `erasing` — ментор попросил стереть, `erased` — слова
 * стёрты, `hidden` — работу с агентом скрыл автор.
 */
export const RECORD_STATES = ['shown', 'erasing', 'erased', 'hidden'] as const;

export const ReportLineVo = v.object({
  id: F.uuid('записи в polis'),
  day: F.string('День записи — ГГГГ-ММ-ДД'),
  kind: F.picklist(RECORD_KINDS, 'что за запись'),
  author: v.optional(
    F.string(
      'Кто записал: имя человека или приложения; нет — итог дня школы или человек без имени',
    ),
  ),
  dayTotal: F.boolean('Это итог дня, записанный самой школой'),
  state: F.picklist(RECORD_STATES, 'что со словами'),
  text: v.optional(F.string('Слова записи, тема работы или текст задачи')),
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
