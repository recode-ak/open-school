import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import { JobDef } from 'dmg-core';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Последние сутки круга (`RoundTerm.isLastDay`): напоминание одно на круг — его
 * держит отметка. О перенесённых кругах не напоминает.
 */
export const RemindLastDayJobDef = JobDef.define({
  name: 'remindLastDay',
  label: 'Напомнить в последний день круга отзывов',
  description:
    'Раз в час с 9:00 до 21:00 по школе ищет в polis круги отзывов, до конца которых не больше суток, и говорит каждому, кто не нажал «Готово»: ещё не писал или не отправил. Один раз на круг; ночью не делает ничего.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [RoundMarkArDef],
  calls: [ListRoundProgressUcDef],
  emits: [RoundMarkEvents.lastDay],
});
