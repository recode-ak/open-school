import {
  GetRoundUcDef,
  ListRoundsUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { JobDef } from 'dmg-core';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Круги, весть о конце которых до школы не дошла: шины не было или polis не
 * ответил на неё вовремя. Раз в час и по поводу шины (`PolisFeed`).
 */
export const TellMissedRoundsJobDef = JobDef.define({
  name: 'tellMissedRounds',
  label: 'Сказать о кругах, весть о конце которых пропала',
  description:
    'Раз в час, при запуске и после пропуска вестей берёт в polis круги отзывов, закрытые за неделю, и о тех, по которым школа ещё не сказала, говорит тем, о ком написали. Ночью событий нет, только отметка: утром скажет `tellNightRounds`. Круги с другим поводом и перенесённые не трогает. Список прочитать не вышло — прогон с отказом: его повторят.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [RoundMarkArDef],
  calls: [ListRoundsUcDef, GetRoundUcDef],
  emits: [RoundMarkEvents.told, RoundMarkEvents.missed],
});
