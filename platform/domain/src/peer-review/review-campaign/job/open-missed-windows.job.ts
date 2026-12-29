import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import {
  GetStreamMembersUcDef,
  ListStudyEndingsUcDef,
} from '@o-scl/domain/stream/contract';
import { JobDef } from 'dmg-core';
import { ReviewCampaignArDef } from '../review-campaign.ar';
import { ReviewCampaignEvents } from '../review-campaign.events';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Окна отзывов, которых не открыла `createStudentCampaign`: событие приходит
 * один раз, и если polis в эту минуту молчал, реакция окна уже не откроет.
 * Ищет закончивших учёбу не раньше, чем за срок окна, у кого окна этого вида
 * нет (`MissedWindowsDqs`), и открывает тем же правилом; срок окна — от
 * открытия.
 */
export const OpenMissedWindowsJobDef = JobDef.define({
  name: 'openMissedWindows',
  label: 'Открыть пропущенные окна отзывов',
  description:
    'Раз в час открывает окна отзывов, которые не открылись сразу после исхода или ухода, — если с него не прошло 3 дня. Вернувшимся и тем, у кого такое окно уже было, не открывает.',
  schedule: { kind: 'interval', intervalMs: HOUR_MS, runAtStart: true },
  scans: [ReviewCampaignArDef],
  calls: [ListStudyEndingsUcDef, GetStreamMembersUcDef, OpenAppTaskUcDef],
  emits: [ReviewCampaignEvents.created],
});
