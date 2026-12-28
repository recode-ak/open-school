import {
  ENROLLMENT_ATTEMPTS_LIMIT,
  ENROLLMENT_LOCK_MS,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { PersonContactVo } from '../../profile/shared/person-data';
import { GroupInviteUrlField } from './group-invite-data';

/** Окно блокировки для текстов: в домене оно в миллисекундах, человеку — в минутах. */
const LOCK_MINUTES = ENROLLMENT_LOCK_MS / 60_000;

/**
 * Готовые строки экрана записи: запрос слова, предел заранее, остаток после
 * неверного слова, блокировка и «уже записан». Их ставит код экрана, показывает
 * представление, берут примеры; числа — из констант лимита домена.
 */
export const STREAM_ENROLL_TEXTS = {
  keyPrompt: '🔑 Введи кодовое слово для записи на поток:',
  limitNote: `${ENROLLMENT_ATTEMPTS_LIMIT} неверных слова закроют запись на ${LOCK_MINUTES} минут.`,
  wrongWord: '❌ Неверное кодовое слово. Осталось попыток:',
  lockedReason: `Слишком много неверных слов — запись закрыта на ${LOCK_MINUTES} минут.`,
  /** `{time}` подставляет вид по `lockedUntil` в зоне места беседы. */
  lockedNote: '⏳ Попробуй снова после {time} по времени школы.',
  enrolledHere: '✅ Ты уже записан на этот поток.',
  /** Поток идёт: вход заявкой, решает ментор. */
  byRequest: 'Поток уже идёт — запись по заявке, решит ментор',
  requestPending: 'Заявка подана — ждёт решения',
  /** После двоеточия вид ставит причину отказа. */
  declinedPrefix: '🚫 Прошлая заявка отклонена:',
  /** После двоеточия вид ставит имя ментора; связь с ним — строкой ника или подсказкой. */
  mentorAsk: 'Вопросы по записи — ментору:',
  /** Экран «Заявка отправлена» после подачи заявки в идущий поток. */
  requestSent: '📨 Заявка отправлена ментору — бот напишет, когда он решит',
} as const;

/** Категория записи человека в этом потоке — из исхода записи домена. */
export const EnrollOwnCategory = v.pipe(
  v.picklist([
    'in_progress',
    'completed',
    'abandoned',
    'requested',
    'declined',
  ]),
  v.description(
    'Исход своей записи в этом потоке; нет — записи в потоке не было',
  ),
);

/**
 * Поля экрана записи: поток, набор, живая запись (своя или чужая), остаток
 * попыток, признак «уже ошибался в серии» и блокировка из домена.
 */
export const StreamEnrollFields = {
  title: v.pipe(v.string(), v.description('Название потока')),
  requiresEnrollmentKey: v.pipe(
    v.boolean(),
    v.description(
      'Запись по кодовому слову: вместо кнопки «Записаться» — поле ввода',
    ),
  ),
  isEnrolling: v.pipe(
    v.boolean(),
    v.description('Поток в наборе — запись сразу'),
  ),
  acceptsEntry: v.pipe(
    v.boolean(),
    v.description('Поток в наборе или идёт — вход открыт'),
  ),
  entryByRequest: v.pipe(
    v.boolean(),
    v.description('Поток идёт: вход заявкой, решает ментор'),
  ),
  enrolledHere: v.pipe(
    v.boolean(),
    v.description(
      'Живая запись — в этом потоке: человек уже записан, запись скрыта',
    ),
  ),
  canApply: v.pipe(
    v.boolean(),
    v.description(
      'Своя запись в этом потоке не мешает записаться или подать заявку: записи нет, заявка отклонена или ушёл из потока в наборе',
    ),
  ),
  ownCategory: v.optional(EnrollOwnCategory),
  blockReason: v.optional(
    v.pipe(
      v.string(),
      v.description(
        'Причина, по которой записаться нельзя: вход закрыт, выбыл, завершил; нет — записаться можно или у экрана своя строка (заявка, отклонение, уже записан)',
      ),
    ),
  ),
  declineReason: v.optional(
    v.pipe(
      v.string(),
      v.description('Причина, по которой ментор отклонил прошлую заявку'),
    ),
  ),
  mentor: v.pipe(
    v.optional(PersonContactVo),
    v.description(
      'Ментор потока для вопросов по записи; нет — профиль не прочитан или смотрит управляющий; без ника вопросы ведут в сообщество',
    ),
  ),
  attemptsLeft: F.int('оставшихся попыток слова'),
  failedInSeries: v.pipe(
    v.boolean(),
    v.description(
      'В текущей серии уже было неверное слово: остаток показываем, предел заранее — нет',
    ),
  ),
  lockedUntil: v.optional(F.timestamp('окончания блокировки записи')),
};

/**
 * Поля экрана «✅ Запись прошла»: данные только своей записи в потоке, которая
 * учится или ждёт решения; у заявки только состояние и название.
 */
export const StreamEnrolledFields = {
  enrolled: v.optional(
    v.pipe(
      v.variant('state', [
        v.object({
          state: v.pipe(
            v.literal('requested'),
            v.description('Заявка ждёт решения ментора'),
          ),
          title: v.pipe(v.string(), v.description('Название потока')),
        }),
        v.object({
          state: v.pipe(
            v.picklist(['enrolled', 'active']),
            v.description('Запись: зачислен и ещё не начал, или учится'),
          ),
          title: v.pipe(v.string(), v.description('Название потока')),
          startDate: v.pipe(
            v.number(),
            v.description(
              'Начало обучения, timestamp; дата и время — по зоне места',
            ),
          ),
          venue: v.optional(
            v.pipe(
              v.string(),
              v.description(
                'Место встречи: адрес или ссылка; нет — строки нет',
              ),
            ),
          ),
          groupInviteUrl: v.optional(GroupInviteUrlField),
          groupSilent: silentFlag('есть ли вход в группу студентов'),
        }),
      ]),
      v.description(
        'Своя запись этого потока; нет — запись не найдена или недоступна',
      ),
    ),
  ),
};

/** Поток примеров: адрес, название, начало обучения и конец блокировки записи — общие у экранов записи. */
export const ENROLL_EXAMPLE = {
  streamId: 'e1a2b3c4-7777-4a5b-8c6d-7e8f90a1b207',
  title: 'JS Core — поток 5',
  startDate: Date.UTC(2026, 8, 7, 9, 0),
  venue: 'ул. Щукина, 5',
  lockedUntil: Date.UTC(2026, 8, 6, 9, 35),
} as const;
