import type { StreamWithRights } from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  type UserPublicView,
} from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { MODULE_ID } from './courses-wishes.test-kit';

/** Поток, его ментор и старт потока приглашения. */
export const STREAM_ID = '5c1f7a40-2b8e-4d6a-9f13-7e0c4b2a8d11';
export const MENTOR_ID = '7d2e9b31-4c5a-4f80-a1b6-3e8d0c9f2a44';
export const STREAM_TITLE = 'JS-1 осень';
export const START = Date.UTC(2026, 9, 1, 5);

const T0 = Date.UTC(2026, 7, 26, 10);

/** Ответ `getStream`: поток в наборе, ключ нужен, права управления нет. */
export const streamOf = (
  extra: Partial<StreamWithRights> = {},
): StreamWithRights => ({
  uuid: STREAM_ID,
  schoolId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  mentorId: MENTOR_ID,
  moduleId: MODULE_ID,
  title: STREAM_TITLE,
  description: 'Первый поток',
  startDate: START,
  status: 'enrollment',
  contentSnapshot: [],
  requiresEnrollmentKey: true,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: true,
  acceptsEntry: true,
  createdAt: T0,
  updatedAt: T0,
  version: 1,
  ...extra,
});

/** Профиль из `getUsersByIds`: ментор; ник — отдельно, `serveNicks`. */
export const userOf = (
  extra: Partial<UserPublicView> = {},
): UserPublicView => ({
  uuid: MENTOR_ID,
  name: 'Алия Нурланова',
  createdAt: T0,
  ...extra,
});

/** Ники людей мира по uuid: у ментора потока — есть. */
export const NICKS: Readonly<Record<string, string>> = {
  [MENTOR_ID]: 'aliya_mentor',
};

/** `getTelegramNicks` — ники тех, о ком спросили; нет строки — ника нет. */
export const serveNicks = (
  kit: RuntimeKit,
  nicks: Readonly<Record<string, string>> = NICKS,
): void => {
  kit.ucs.answer(GetTelegramNicksUcDef, (call) =>
    ok({
      nicks: (call.input as { userIds: string[] }).userIds.flatMap((userId) => {
        const nick = nicks[userId];
        return nick === undefined ? [] : [{ userId, nick }];
      }),
    }),
  );
};
