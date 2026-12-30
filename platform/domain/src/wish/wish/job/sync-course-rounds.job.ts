import {
  CloseRoundUcDef,
  GetRoundUcDef,
  ListRoundProgressUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { JobDef } from 'dmg-core';
import { WishArDef } from '../wish.ar';
import { WishEvents } from '../wish.events';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Сводит желания с кругами polis, когда они разошлись: круг открылся, а желание не
 * записалось; анкета кончилась, а весть не дошла.
 */
export const SyncCourseRoundsJobDef = JobDef.define({
  name: 'syncCourseRounds',
  label: 'Свести желания с анкетами polis',
  description:
    'Раз в час закрывает анкеты курса старше часа, которых не ждёт ни одно желание, и решает желания, чья анкета уже кончилась. Анкеты, перенесённые в polis, не закрывает. Polis молчит — ничего не меняет.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [WishArDef],
  calls: [ListRoundProgressUcDef, GetRoundUcDef, CloseRoundUcDef],
  emits: [WishEvents.confirmed],
});
