import { describe, expect, it } from 'bun:test';
import { AbandonmentRecipientsDqs } from './abandonment-recipients.dqs';
import type { Who } from './abandonment-recipients.types';
import { StreamAr } from './stream/stream.ar';
import { stored } from './stream/stream.fixture';
import type { AbandonCause } from './student/study-outcome.types';

// Кого известить об уходе студента: правило пропуска по инициатору и причине
// ухода. Пустой ответ — сообщение не нужно никому; прежние записи «снят
// ментором» сообщений не порождают (снятия больше нет, D-OS-23).

const MENTOR = '66666666-6666-4666-8666-666666666666';
const STUDENT_USER = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';

const stream = StreamAr.restore(stored('active', { mentorId: MENTOR }));
const asking = (who: Who, cause: AbandonCause) =>
  new AbandonmentRecipientsDqs(stream).recipients({
    userId: STUDENT_USER,
    who,
    cause,
  });

describe('AbandonmentRecipientsDqs', () => {
  it('self + voluntary — адресат ментор потока, идентификатор студента не выдаётся', () => {
    expect(asking('self', 'voluntary')).toEqual([{ mentorId: MENTOR }]);
  });

  // Д-17 (Ф5): запись платформы — студенту и ментору, поле адресата — по
  // сообщению, чтобы одно правило кормило три уведомления без пересечений.
  it('platform + inactivity — студент (userId) и ментор потока (lapseMentorId)', () => {
    expect(asking('platform', 'inactivity')).toEqual([
      { userId: STUDENT_USER },
      { lapseMentorId: MENTOR },
    ]);
  });

  it.each([
    ['mentor', 'inactivity'],
    ['mentor', 'by_mentor'],
    ['self', 'inactivity'],
    ['platform', 'voluntary'],
    ['self', 'by_mentor'],
    ['mentor', 'voluntary'],
  ] as const)('%s + %s — сообщать некому', (who, cause) => {
    expect(asking(who, cause)).toEqual([]);
  });

  it.each([
    ['self', 'voluntary'],
    ['platform', 'inactivity'],
  ] as const)('потока нет — пусто и для %s + %s', (who, cause) => {
    expect(
      new AbandonmentRecipientsDqs(undefined).recipients({
        userId: STUDENT_USER,
        who,
        cause,
      }),
    ).toEqual([]);
  });
});
