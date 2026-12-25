import { StudentErrors } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Тексты просьбы ушедшего вернуться — один источник для карточки потока,
 * экрана-подтверждения, «перестал учиться» и решения ментора (spec
 * leave-return SC-2, SC-4…SC-6; образцы утверждены, дословно).
 */
export const RETURN_REQUEST_TEXTS = {
  /** Кнопка просьбы — на карточке, в подтверждении и в «перестал учиться». */
  button: '📨 Попроситься обратно',
  /** Строка о кнопке: на карточке — с точкой, в сообщении — без неё. */
  offer:
    '📨 Попроситься обратно — ментор получит просьбу; примет — продолжишь с того же шага',
  confirmTitle: '📨 Попроситься обратно?',
  confirmText:
    'Ментор получит просьбу и решит. Примет — продолжишь с того же шага, прогресс сохранён.',
  sent: '📨 Просьба отправлена ментору — бот напишет, когда он решит',
  toStream: '📋 К потоку',
  /** Просить не о чем — запись снова учится: текст отказа `STUDYING_THIS_STREAM`. */
  studying: StudentErrors.STUDYING_THIS_STREAM.label,
} as const;

/**
 * Тексты решения ментора по просьбе — у карточки задачи и экрана просьбы из
 * «📨 Заявки» (SC-5, SC-6).
 */
export const RETURN_DECISION_TEXTS = {
  title: '↩️ {name} просится обратно в поток «{streamTitle}»',
  line: 'Примешь — продолжит с того же шага, прогресс сохранён. Отклонишь — увидит причину и сможет попроситься снова.',
  left: {
    lapsed: '🚪 Перестал учиться: {left.day}',
    self: '🚪 Покинул учёбу сам: {left.day}',
    other: '🚪 Покинул учёбу: {left.day}',
  },
  lastDecline:
    '🚫 Прошлую просьбу ты отклонил {lastDecline.day}: {lastDecline.reason}',
  progress:
    '📊 Прогресс: пройдено {progress.completed} из {progress.total} шагов',
  approveEffect: 'продолжит с того же шага и получит сообщение',
  declineEffect: 'напишешь причину, человек её получит',
  approved: '✅ Просьба принята: {name} снова в потоке.',
  declined: '❌ Просьба отклонена: {name} получит причину.',
  /** Экран просьбы, решённой или чужой: текст отказа домена `RETURN_NOT_PENDING`. */
  decided: StudentErrors.RETURN_NOT_PENDING.label,
} as const;

/** Подтверждение «Принять» просьбы — одно у карточки задачи и экрана просьбы. */
export const RETURN_APPROVE_CONFIRM = {
  label: 'Принять просьбу?',
  description:
    'Студент получит сообщение и продолжит с того же шага, прогресс сохранён.',
} as const;

/** Подсказки решений по просьбе — у карточки задачи и экрана просьбы. */
export const RETURN_DECISION_HINTS = {
  approve: 'Студент снова учится с прежним прогрессом и получит сообщение',
  decline: 'Отказать — укажи причину, студент получит сообщение',
} as const;

/** Как ушёл попросившийся: сам, «перестал учиться» или иначе (старые записи). */
export const ReturnLeftHow = v.pipe(
  v.picklist(['self', 'lapsed', 'other']),
  v.description(
    'Как ушёл: self — сам, lapsed — записано «перестал учиться», other — прочее (старая запись «снят ментором»)',
  ),
);

/** Пройдено из всего — прогресс по модулю (число домена). */
export const ReturnProgressVo = v.pipe(
  v.object({
    completed: F.int('Пройдено шагов'),
    total: F.int('Всего шагов'),
  }),
  v.description('Прогресс по модулю; не прочитан — поля нет'),
);

/**
 * Сведения просьбы для ментора — у карточки задачи и экрана просьбы: как и
 * когда ушёл (день — коротко по зоне места), прошлый отказ, прогресс.
 */
export const ReturnDecisionFields = {
  streamId: F.uuid('потока — адрес решения'),
  studentId: F.uuid('записи ушедшего — адрес решения'),
  name: v.pipe(
    v.string(),
    v.description('Имя попросившегося; профиля нет — «Студент»'),
  ),
  streamTitle: v.pipe(v.string(), v.description('Название потока')),
  left: v.optional(
    v.pipe(
      v.object({
        how: ReturnLeftHow,
        day: v.pipe(
          v.string(),
          v.description('День ухода коротко: «12 нояб.»'),
        ),
      }),
      v.description('Как и когда ушёл; зоны места нет — поля нет'),
    ),
  ),
  lastDecline: v.optional(
    v.pipe(
      v.object({
        day: v.pipe(v.string(), v.description('День отказа коротко')),
        reason: v.pipe(v.string(), v.description('Причина прошлого отказа')),
      }),
      v.description('Прошлый отказ по просьбе (О-2); не было — поля нет'),
    ),
  ),
  progress: v.optional(ReturnProgressVo),
};

/** Идентификаторы и тексты примеров просьбы вернуться (spec SC-4…SC-6). */
export const RETURN_REQUEST_EXAMPLE = {
  streamId: 'e1a2b3c4-7777-4a5b-8c6d-7e8f90a1b207',
  studentId: 'e1a2b3c4-dddd-4a5b-8c6d-7e8f90a1b2d1',
  userId: 'e1a2b3c4-eeee-4a5b-8c6d-7e8f90a1b2e1',
  streamTitle: 'Fullstack JavaScript — осень',
  name: 'Тимур Ахметов',
  nick: 'timur_a',
  reason: 'Поток ушёл далеко вперёд — приходи в весенний.',
  /** 14 дек. 2026, 10:00 по Уральску. */
  requestedAt: Date.UTC(2026, 11, 14, 5),
  /** 12 нояб. 2026. */
  leftAt: Date.UTC(2026, 10, 12, 5),
  /** 3 дек. 2026. */
  declinedAt: Date.UTC(2026, 11, 3, 5),
} as const;
