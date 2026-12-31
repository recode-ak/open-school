import type { StreamWithRights } from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import type { UserView } from '@o-scl/domain/user/contract';
import { userOf as personOf } from '@o-scl/fe-app/testing';
import { type DomainError, ErrorDef, err } from 'dmg-core';

// Люди и потоки тестов кода отзывов. Все имена и названия вымышленные.

/** Ментор потока, студент — субъект окна и два его одногруппника. */
export const MENTOR = '00000000-0000-4000-8000-0000000b0001';
export const SUBJECT = '00000000-0000-4000-8000-0000000b0002';
export const PEER_A = '00000000-0000-4000-8000-0000000b0003';
export const PEER_B = '00000000-0000-4000-8000-0000000b0004';
export const SUBJECT_2 = '00000000-0000-4000-8000-0000000b0005';

/** Их потоки. */
export const STREAM_1 = '00000000-0000-4000-8000-0000000d0001';
export const STREAM_2 = '00000000-0000-4000-8000-0000000d0002';
export const STREAM_3 = '00000000-0000-4000-8000-0000000d0003';

/** Название потока по умолчанию (`STREAM_1`). */
export const STREAM_TITLE = 'JS Core — Поток 1';

/** Имена людей по умолчанию. */
export const NAMES: Readonly<Record<string, string>> = {
  [MENTOR]: 'Алексей Ментор',
  [SUBJECT]: 'Иван Студентов',
  [PEER_A]: 'Пётр Одногруппников',
  [PEER_B]: 'Мария Одногруппникова',
  [SUBJECT_2]: 'Ольга Студентова',
};

/** Адреса экранов в ответах `moved`. */
export const SCREEN = {
  hub: 'openSchoolUi/peer-review/reviewHub',
  campaign: 'openSchoolUi/peer-review/reviewCampaign',
  input: 'openSchoolUi/peer-review/reviewInput',
  guide: 'openSchoolUi/peer-review/reviewGuide',
} as const;

const T0 = Date.UTC(2026, 10, 20, 10);

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** Ответ `getStream`: завершённый поток без прав управления. */
export const streamOf = (
  streamId: string,
  title: string,
): StreamWithRights => ({
  uuid: streamId,
  polisId: streamPolisOf(streamId),
  schoolId: '00000000-0000-4000-8000-0000000f0001',
  mentorId: MENTOR,
  moduleId: '00000000-0000-4000-8000-0000000f0002',
  title,
  description: 'Поток курса',
  startDate: T0,
  status: 'completed',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: false,
  acceptsEntry: false,
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});

/** Профиль из `getUsersByIds`. */
export const userOf = (uuid: string, name: string): UserView =>
  personOf({ uuid, name, createdAt: T0 });
