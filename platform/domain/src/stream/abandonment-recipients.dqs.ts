import type { ReadonlyAr } from 'dmg-core';
import type { Recipient, Who } from './abandonment-recipients.types';
import type { StreamAr } from './stream/stream.ar';
import type { AbandonCause } from './student/study-outcome.types';

/**
 * DQS «кого известить об уходе студента» — правило пропуска по инициатору и
 * причине ухода (D-40, DOM-15): домен решает, кому нужно сообщение, поле
 * адресата — по сообщению, чтобы одно правило кормило три уведомления без
 * пересечений. Ушёл сам — ментору потока (`mentorId`); записала платформа по
 * сроку без занятий — студенту (`userId`) и ментору потока (`lapseMentorId`).
 * Прочее, в том числе прежние записи ментора, — никому.
 * Идентификатор студента не выдаётся, когда адресат — не он. Потока нет —
 * некому.
 */
export class AbandonmentRecipientsDqs {
  constructor(private readonly stream: ReadonlyAr<StreamAr> | undefined) {}

  /** Адресаты уведомления об уходе студента `userId`; пусто — сообщать некому. */
  recipients({
    userId,
    who,
    cause,
  }: {
    userId: string;
    who: Who;
    cause: AbandonCause;
  }): Recipient[] {
    if (!this.stream) return [];
    const mentorId = this.stream.mentorId();
    if (who === 'self' && cause === 'voluntary') return [{ mentorId }];
    if (who === 'platform' && cause === 'inactivity') {
      return [{ userId }, { lapseMentorId: mentorId }];
    }
    return [];
  }
}
