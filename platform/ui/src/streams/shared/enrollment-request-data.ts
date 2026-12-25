import { F } from 'dmg-core';
import * as v from 'valibot';
import { PersonVo } from '../../profile/shared/person-data';
import { StreamTitle } from './inactivity-data';

/**
 * Поля экрана заявки: название потока, человек и момент подачи, признак «ждёт
 * решения» и строка итога решённой заявки. Профиля нет — строки человека нет; решённая заявка не раскрывает ни человека, ни момента подачи.
 */
export const EnrollmentRequestFields = {
  streamTitle: StreamTitle,
  applicant: v.pipe(
    v.optional(PersonVo),
    v.description('Подавший заявку; профиль не найден или заявка решена — нет'),
  ),
  requestedAt: v.optional(F.timestamp('подачи заявки')),
  pending: v.pipe(
    v.boolean(),
    v.description('Заявка ждёт решения; решена или адрес чужой — нет'),
  ),
  decisionLabel: v.optional(
    v.pipe(
      v.string(),
      v.description('Строка итога решённой заявки; ждёт решения — поля нет'),
    ),
  ),
};

/**
 * Подтверждение «Принять» заявки в идущий поток — одно у экрана заявки и
 * карточки задачи «Моих задач».
 */
export const ENROLLMENT_APPROVE_CONFIRM = {
  label: 'Принять заявку?',
  description:
    'Студент получит сообщение и начнёт учиться в потоке с первого шага.',
} as const;

/** Подсказки решений заявки в идущий поток — у экрана заявки и карточки задачи. */
export const ENROLLMENT_DECISION_HINTS = {
  approve: 'Пустить человека в поток — он получит сообщение',
  decline: 'Отказать — укажи причину, студент получит сообщение',
} as const;

/** Идентификаторы и тексты примеров экрана заявки и уведомлений о входе. */
export const ENROLLMENT_REQUEST_EXAMPLE = {
  streamId: 'e1a2b3c4-7777-4a5b-8c6d-7e8f90a1b207',
  studentId: 'e1a2b3c4-aaaa-4a5b-8c6d-7e8f90a1b2a1',
  streamTitle: 'JS Core — поток 5',
  studentName: 'Алия Студентова',
  requestedAt: Date.UTC(2026, 9, 5, 9, 35),
  reason: 'Группа уже собрана — приходи в следующий поток',
} as const;

/** Причина отказа предельной длины домена (500 символов): проверка лимитов сообщения (CH-01). */
export const LONG_DECLINE_REASON = 'Группа уже собрана. '
  .repeat(30)
  .slice(0, 500);

/** Причина со спецсимволами MarkdownV2 — проверка экранирования. */
export const MARKDOWN_DECLINE_REASON =
  'Мест нет_(_группа*полная_)_ [см. правила](https://example.com) #5 +1 = 2!';
