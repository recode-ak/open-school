import { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  ListStudyEndingsUcDef,
} from '@o-scl/domain/stream/contract';
import { JobDef } from 'dmg-core';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Круги отзывов, которых не открыла `openReviewRound`: событие приходит один раз,
 * и если polis в эти минуты молчал, реакция круга уже не откроет. Срок круга — от
 * открытия. Агрегатов модуля не меняет.
 */
export const OpenMissedRoundsJobDef = JobDef.define({
  name: 'openMissedRounds',
  label: 'Открыть пропущенные круги отзывов',
  description:
    'Раз в час открывает круги отзывов, которые не открылись сразу после исхода или ухода, — если с него не прошло 3 дня. Вернувшимся не открывает; круг уже был — второго не заводит.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  calls: [ListStudyEndingsUcDef, GetStreamMembersUcDef, OpenRoundUcDef],
});
