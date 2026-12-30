import { testUuid } from 'dmg-core/testing';
import type { StreamMembersView } from './uc/get-stream-members.uc';

/** Полис потока в тестах: у каждого потока свой, как и у сервера. */
export const streamPolisOf = (streamId: string): string =>
  testUuid(`полис потока ${streamId}`);

type Members = NonNullable<StreamMembersView>;

/** Ответ `getStreamMembers`: тест называет ментора и студентов, поток — любой. */
export const streamMembersOf = (
  given: Pick<Members, 'mentorId' | 'students'> & Partial<Members>,
): Members => ({
  polisId: streamPolisOf('любой'),
  title: 'Поток',
  startDate: Date.UTC(2026, 9, 1, 5),
  ...given,
});
