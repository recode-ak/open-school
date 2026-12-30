import {
  CloseRoundUcDef,
  ListRoundProgressUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamMembersUcDef } from '@o-scl/domain/stream/contract';
import { JobDef } from 'dmg-core';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Сверка: студент вернулся, а круг «ушёл» открыт — polis молчал при возврате, или
 * круг открылся уже после него. Агрегатов модуля не меняет.
 */
export const CloseReturnedRoundsJobDef = JobDef.define({
  name: 'closeReturnedRounds',
  label: 'Закрыть круги вернувшихся',
  description:
    'Раз в час сверяет открытые круги отзывов об уходе с составом потока и закрывает круг того, кто снова учится: не позже часа после того, как polis ответил. Потока нет — круг не трогает.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  calls: [ListRoundProgressUcDef, GetStreamMembersUcDef, CloseRoundUcDef],
});
