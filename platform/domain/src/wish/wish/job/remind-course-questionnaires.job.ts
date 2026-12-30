import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import { JobDef } from 'dmg-core';
import { WishArDef } from '../wish.ar';
import { WishEvents } from '../wish.events';

const HOUR_MS = 60 * 60 * 1000;

/** Ступени — `WishAr.remind`; ночью человека не беспокоят. */
export const RemindCourseQuestionnairesJobDef = JobDef.define({
  name: 'remindCourseQuestionnaires',
  label: 'Напомнить о незаконченных анкетах курса',
  description:
    'Раз в час, с 9 до 21 по школе, ищет начатые анкеты курса, где человек молчит сутки или неделю, и просит напомнить. О перенесённых в polis анкетах молчит. Анкету не закрывает.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [WishArDef],
  calls: [ListRoundProgressUcDef],
  emits: [WishEvents.reminded],
});
