import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { PersonCaller } from 'dmg-core';

/**
 * Кто пишет боту: вызывающий и его ник из записи — для сверки с Telegram.
 * Ник рядом, а не в субъекте: права и экраны его не видят.
 */
export type RecognizedPerson = {
  readonly caller: PersonCaller<OpenSchoolSubject>;
  /** Нет — ника в записи нет или человек незнаком. */
  readonly nick?: string;
};
