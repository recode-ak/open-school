import {
  type MyCampaignCard,
  type MyRecipientsView,
  ReviewCampaignErrors,
} from '@o-scl/domain/peer-review/contract';
import { CoreErrors, type DomainError } from 'dmg-core';
import type { RecipientRole } from './campaign-window.types';

/**
 * Живое окно кампании по уже прочитанным выходам UC: адресаты автора и его
 * карточка из «моих» кампаний. Читает UC код экрана сам, в порядке, который не
 * раскрывает чужую кампанию: класс только разбирает ответы.
 */
export class CampaignWindow {
  constructor(
    readonly view: MyRecipientsView,
    readonly card: MyCampaignCard,
  ) {}

  /**
   * Отказ чтения адресатов, который значит «кампании для автора нет»:
   * несуществующая и чужая неотличимы, факт существования не раскрывается.
   */
  static isAbsent(error: DomainError): boolean {
    return (
      error.code === ReviewCampaignErrors.NOT_FOUND.code ||
      error.code === CoreErrors.ACCESS_DENIED.code
    );
  }

  /** Окно закрыто: остаток 0. Карточек закрытых окон в «моих» нет. */
  static isClosed(view: MyRecipientsView): boolean {
    return view.daysLeft === 0;
  }

  /** Субъект окна, чьё имя нужно ментору; студенту имя субъекта не нужно. */
  get subjectToShow(): string | undefined {
    return this.view.myRole === 'mentor' ? this.card.subjectId : undefined;
  }

  /** Роль адресата в этом окне: ментор потока известен из ответа. */
  roleOf(userId: string): RecipientRole {
    return userId === this.view.mentorId ? 'mentor' : 'student';
  }

  /** Адресат автора по идентификатору. */
  recipient(userId: string) {
    return this.view.recipients.find((item) => item.userId === userId);
  }
}
