import { GetCompletionHoldsUcDef } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { PersonVo } from '../../profile/shared/person-data';
import { GroupInviteUrlField } from './group-invite-data';
import { ReturnLeftHow, ReturnProgressVo } from './return-request-data';

/**
 * Строка каталога: подпись собирает код экрана — значок статуса и название,
 * обрезанное по пределу подписи кнопки.
 */
export const StreamRow = v.object({
  streamId: F.uuid('потока строки каталога'),
  label: v.pipe(
    v.string(),
    v.description(
      'Готовая подпись строки: значок статуса и название, до 44 знаков',
    ),
  ),
});

/** Поток каталога: адрес карточки и готовая подпись. */
export type StreamRowData = v.InferOutput<typeof StreamRow>;

/** Поля карточки потока, которые видит и по которым действует человек. */
export const StreamCardFields = {
  title: v.pipe(v.string(), v.description('Название потока')),
  description: v.pipe(
    v.string(),
    v.description('Описание потока; обрезку по лимиту делает представление'),
  ),
  mentor: v.pipe(
    v.optional(PersonVo),
    v.description('Ментор потока; профиль не найден — строки нет'),
  ),
  startDate: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description(
      'Момент старта потока; представление показывает дату и время по зоне места',
    ),
  ),
  venue: v.optional(
    v.pipe(
      v.string(),
      v.description('Место встречи: адрес или ссылка; не указано — строки нет'),
    ),
  ),
  studentsCount: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description('Студентов потока: все записи, включая ушедших'),
  ),
  statusLabel: v.pipe(
    v.string(),
    v.description('Готовая подпись статуса: значок и словами'),
  ),
  moduleTitle: v.optional(
    v.pipe(
      v.string(),
      v.description('Название модуля потока; модуль не читается — строки нет'),
    ),
  ),
  hasReviews: v.pipe(
    v.boolean(),
    v.description('У потока есть отзывы — доступно «💬 Отзывы»'),
  ),
  reviewsSilent: silentFlag('есть ли отзывы'),
  isEnrolling: v.pipe(
    v.boolean(),
    v.description('Поток в наборе: записаться можно сразу'),
  ),
  acceptsEntry: v.pipe(
    v.boolean(),
    v.description(
      'Поток в наборе или идёт: записаться можно, в идущем — заявкой',
    ),
  ),
  requiresEnrollmentKey: v.pipe(
    v.boolean(),
    v.description('Запись по кодовому слову: слово у потока задано'),
  ),
  canManage: v.pipe(
    v.boolean(),
    v.description('Человек управляет потоком: ментор или модератор'),
  ),
  canActivate: v.pipe(
    v.boolean(),
    v.description('Поток можно запустить — доступно «🚀 Запустить»'),
  ),
  canComplete: v.pipe(
    v.boolean(),
    v.description('Поток можно завершить — доступно «✅ Завершить»'),
  ),
  canArchive: v.pipe(
    v.boolean(),
    v.description('Поток можно отправить в архив — доступно «📁 В архив»'),
  ),
  canEditDescription: v.pipe(
    v.boolean(),
    v.description(
      'Человек вправе править тексты потока и поток не в архиве — доступно «✏️ Описание»',
    ),
  ),
  canEditEnrollment: v.pipe(
    v.boolean(),
    v.description(
      'Человек вправе править кодовое слово, поток в наборе или идёт — доступно «✏️ Кодовое слово»; дата старта — только в наборе',
    ),
  ),
  canChooseNext: v.pipe(
    v.boolean(),
    v.description(
      'У человека завершённая запись этого потока (прошёл или нет) — доступно «🤔 Что дальше?»; имя из задачи, «дальше» тут ни при чём',
    ),
  ),
  version: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description('Версия потока: форма правки несёт её в `editStream`'),
  ),
  goal: v.optional(v.pipe(v.string(), v.description('Цель обучения потока'))),
  result: v.optional(
    v.pipe(v.string(), v.description('Результат обучения потока')),
  ),
  rules: v.optional(
    v.pipe(v.string(), v.description('Правила прохождения потока')),
  ),
  targetAudience: v.optional(
    v.pipe(v.string(), v.description('Целевая аудитория потока')),
  ),
  additional: v.optional(
    v.pipe(v.string(), v.description('Дополнительная информация потока')),
  ),
  left: v.optional(
    v.pipe(
      v.object({
        how: ReturnLeftHow,
        progress: v.optional(ReturnProgressVo),
        closed: F.boolean(
          'Поток завершён или в архиве — вернуться в него нельзя, кнопки нет',
        ),
        pendingAt: v.optional(F.timestamp('подачи ждущей просьбы вернуться')),
        lastDecline: v.optional(
          v.pipe(
            v.string(),
            v.description('Причина отказа ментора по прошлой просьбе'),
          ),
        ),
      }),
      v.description(
        'Своя ушедшая запись этого потока, поток идёт или закрыт: строки ухода и просьбы вернуться; поток в наборе — поля нет',
      ),
    ),
  ),
  leftInEnrollment: v.optional(
    F.boolean(
      'Своя запись этого потока — «ушёл», поток в наборе: строка «записаться снова можно, пока идёт набор»; иначе поля нет',
    ),
  ),
  enrollmentKey: v.optional(
    F.sensitive(
      v.pipe(
        v.string(),
        v.description(
          'Кодовое слово потока; читает только вправе править, иначе поля нет',
        ),
      ),
    ),
  ),
  activeStudentId: v.optional(F.uuid('живой записи студента в этом потоке')),
  groupInviteUrl: v.optional(GroupInviteUrlField),
  completionBlockers: v.optional(
    v.pipe(
      v.object({
        withoutOutcome: v.pipe(
          v.array(F.uuid('студента без итога')),
          v.description(
            'Студенты без итога — учатся, зачислены или на паузе, давние первыми',
          ),
        ),
        requests: v.pipe(
          v.number(),
          v.integer(),
          v.minValue(0),
          v.description('Ждущих решения заявок в поток'),
        ),
      }),
      v.description(
        'Кто мешает завершить поток — из `getStream`, только при праве завершить: есть — «✅ Завершить» отключена с причиной',
      ),
    ),
  ),
  completionHolds: v.optional(
    v.pipe(
      GetCompletionHoldsUcDef.output,
      v.description(
        'Что держит полис потока — из `getCompletionHolds`, только когда итог есть у каждого и заявок нет; не прочитано — поля нет',
      ),
    ),
  ),
  memberNames: v.optional(
    v.pipe(
      v.array(
        v.object({
          userId: F.uuid('студента потока'),
          name: v.pipe(v.string(), v.description('Имя студента в профиле')),
        }),
      ),
      v.description(
        'Имена студентов потока из профилей — только при праве завершить: причина «Поток пока не завершить» и отказ после нажатия называют мешающих по ним; профиля нет — строки нет',
      ),
    ),
  ),
  requestsCount: v.optional(
    v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description(
        'Ждущих заявок в идущий поток; есть только у ментора потока и при непустом списке — доступно «📨 Заявки»',
      ),
    ),
  ),
};
