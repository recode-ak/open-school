import type * as v from 'valibot';
import type { AbandonDetailsVo } from './student/student.state';

/** Инициатор ухода — поле payload `StudentEvents.abandoned`; словарь — `AbandonDetailsVo`. */
export type Who = v.InferOutput<typeof AbandonDetailsVo>['who'];

/**
 * Адресат уведомления об уходе — поле по сообщению: ментор потока о
 * самовыходе (`mentorId`), сам студент о записи платформы (`userId`), ментор
 * потока о записи платформы (`lapseMentorId`).
 */
export type Recipient = {
  readonly mentorId?: string;
  readonly userId?: string;
  readonly lapseMentorId?: string;
};
