import { GetRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { JobDef } from 'dmg-core';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Круги, о которых `tellRound` ночью промолчала: отметка есть, а «сказано» в ней
 * нет. Днём говорит о закрытых тем же правилом; открытые (о них напоминали) ждут
 * своего конца. Тем же прогоном — о том, что ночью исправили или дописали.
 */
export const TellNightRoundsJobDef = JobDef.define({
  name: 'tellNightRounds',
  label: 'Сказать утром о кругах, закрытых ночью',
  description:
    'Раз в час с 9:00 до 21:00 по школе берёт отметки о кругах отзывов, по которым ещё не сказано, читает эти круги в polis и о закрытых говорит тем, о ком написали; затем — об отзывах, исправленных ночью, и о дописанном к ним. Ночью не делает ничего.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [RoundMarkArDef],
  calls: [GetRoundUcDef],
  emits: [
    RoundMarkEvents.told,
    RoundMarkEvents.missed,
    RoundMarkEvents.revised,
    RoundMarkEvents.ownWord,
  ],
});
