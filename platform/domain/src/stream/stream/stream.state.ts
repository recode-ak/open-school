import { ContentSnapshotVo } from '@o-scl/domain/course/contract';
import { BaseEntityFields, F, type FieldMeaningJson } from 'dmg-core';
import * as v from 'valibot';
import {
  AdditionalVo,
  ENROLLMENT_KEY_MEANING,
  GoalVo,
  ResultVo,
  RulesVo,
  TargetAudienceVo,
  VenueVo,
} from '../shared/stream-fields';

/**
 * Заголовок или описание: края обрезаются; `noun` — имя поля в сообщении
 * для человека. Смысл и описание стоят до преобразования — JSON Schema
 * (`toJsonSchema`) обрывается на первом `transform`.
 */
const trimmed = (
  description: string,
  noun: string,
  meaning: FieldMeaningJson,
) =>
  v.pipe(
    F.meaning(v.string(), meaning),
    v.description(description),
    v.transform((value) => value.trim()),
    v.nonEmpty(`${noun} не может быть пустым`),
  );

/**
 * Действия, которые хранит polis: `create` — новый поток, остальные — переходы
 * `StreamArDef.transitions` под теми же именами.
 */
export const STREAM_BEGUN_ACTIONS = ['create', 'activate', 'complete'] as const;

/**
 * «Начато» (D-OS-28): действие отдано polis, ответ ещё не записан. Повтор берёт
 * момент и автора отсюда; пока поле стоит, других перемен у потока нет.
 */
export const StreamBegunVo = v.pipe(
  v.object({
    action: F.picklist(STREAM_BEGUN_ACTIONS, 'начатого действия с потоком'),
    at: F.timestamp('действия: им датируется всё, что оно запишет'),
    by: F.uuid('начавшего действие'),
    calledAt: F.timestamp('последнего вызова polis'),
    refused: v.optional(
      F.boolean('polis отверг новый поток: хранить его незачем'),
    ),
  }),
  v.description('Действие, начатое в polis и ещё не записанное в школе'),
);
export type StreamBegun = v.InferOutput<typeof StreamBegunVo>;

/**
 * Entity потока — единственное место структуры состояния. Legacy-записи
 * читаются: нет `updatedAt` → `createdAt`, нет
 * `version` → 0 (D-36).
 */
export const StreamState = v.object({
  ...BaseEntityFields,
  schoolId: F.uuid('школы'),
  mentorId: F.uuid('ментора потока'),
  moduleId: F.uuid('модуля потока'),
  title: trimmed('Заголовок потока', 'Название', {
    label: 'Название потока',
    hint: 'Так поток увидят студенты в каталоге',
    example: 'Fullstack JavaScript — зима',
  }),
  description: trimmed('Описание потока', 'Описание', {
    label: 'Описание',
    hint: 'О чём поток и что в нём происходит',
  }),
  startDate: F.timestamp('начала потока', {
    label: 'Дата и время старта',
    hint: 'Когда первое занятие — по времени школы',
    example: '05.12.2026 19:00',
  }),
  /** Место встречи: необязательно — у потоков до поля его нет. */
  venue: v.pipe(
    v.optional(VenueVo),
    v.description('Место встречи потока: адрес или ссылка; нет — не указано'),
  ),
  status: F.picklist(
    ['enrollment', 'active', 'completed', 'archived'],
    'Статус потока: набор, идёт, завершён, в архиве',
  ),
  goal: v.pipe(v.optional(GoalVo), v.description('Цель обучения')),
  result: v.pipe(v.optional(ResultVo), v.description('Результат обучения')),
  rules: v.pipe(v.optional(RulesVo), v.description('Правила прохождения')),
  additional: v.pipe(
    v.optional(AdditionalVo),
    v.description('Дополнительные материалы'),
  ),
  targetAudience: v.pipe(
    v.optional(TargetAudienceVo),
    v.description('Целевая аудитория'),
  ),
  /**
   * Не `EnrollmentKeyVo`: его `nonEmpty` ужесточил бы чтение хранимых
   * записей; смысл — тот же, что у поля входов.
   */
  enrollmentKey: F.sensitive(
    v.pipe(
      v.optional(F.meaning(v.string(), ENROLLMENT_KEY_MEANING)),
      v.description('Кодовое слово для зачисления'),
    ),
  ),
  /**
   * Срок без занятий в днях: целое ≥ 1. Границы 10–90 — у входа правки, не у
   * хранения: сужение границ не сломает чтение лежащих потоков. Нет — 30
   * (`StreamAr.idleTermDays()`).
   */
  idleTermDays: v.optional(
    v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description(
        'Срок без занятий в днях: столько дней молчания до предупреждения студенту; нет — 30',
      ),
    ),
  ),
  /**
   * Момент завершения потока: факт, ставит переход `complete`. Наружу
   * отдаётся — карточка показывает дату.
   */
  completedAt: v.optional(F.timestamp('завершения потока')),
  /**
   * Момент запуска потока: факт, ставит переход `activate`. По нему записи,
   * активированные запуском, отличаются от принятых в идущий поток и
   * возвращённых (`activeSince` = `launchedAt`). У потоков, запущенных до
   * поля, его нет; прежний код при откате его отбрасывает. Наружу не отдаётся.
   */
  launchedAt: v.optional(F.timestamp('запуска потока')),
  /**
   * Номер потока в школе: выдаёт нумератор при создании, дальше не меняется.
   * Им различаются имена потоков в polis. У потоков до поля номера нет; прежний
   * код при откате его отбрасывает. Наружу не отдаётся, как и следующие два.
   */
  number: v.optional(F.int('Номер потока в школе')),
  /** Кто запустил поток; у запущенных до поля — неизвестно. */
  launchedBy: v.optional(F.uuid('запустившего поток')),
  /** Кто завершил поток; у завершённых до поля — неизвестно. */
  completedBy: v.optional(F.uuid('завершившего поток')),
  /**
   * Тема потока в группе студентов: `handle` — непрозрачная строка
   * `<chat_id>:<thread_id>`, домен её не разбирает; `removeAt` — момент, с
   * которого тему удаляет Job (его считает UC завершения); `announcedAt` —
   * момент напоминания «тема скоро удалится» (раз на поток). Тема жива, пока
   * ключ есть; `handle` содержит id группы и открыт во внутренних логах
   * (D-124 dmg-core).
   */
  topic: v.optional(
    v.pipe(
      v.object({
        handle: v.pipe(
          v.string(),
          v.description('Ссылка на тему в группе: <chat_id>:<thread_id>'),
          v.nonEmpty('Ссылка на тему не может быть пустой'),
        ),
        removeAt: v.optional(F.timestamp('удаления темы')),
        announcedAt: v.optional(
          F.service(F.timestamp('напоминания выпускникам об удалении темы')),
        ),
      }),
      v.description(
        'Тема потока в группе студентов: ссылка и момент, с которого её удаляет Job',
      ),
    ),
  ),
  /**
   * Момент удаления темы: факт, ставит переход `markTopicRemoved`.
   * Источник «у потока была тема» для оснований группы; наружу не отдаётся.
   */
  topicRemovedAt: v.optional(F.timestamp('удаления темы потока')),
  /**
   * Момент смены кодового слова: неудачи записи попыток раньше него
   * не считаются. Ставит правка поля слова; наружу не отдаётся.
   */
  enrollmentKeyChangedAt: F.service(
    v.optional(F.timestamp('последней смены кодового слова')),
  ),
  /** Наружу не отдаётся: до завершения поток виден прежним. */
  begun: v.optional(StreamBegunVo),
  contentSnapshot: v.pipe(
    ContentSnapshotVo,
    v.description('Снимок контента модуля на момент создания потока'),
  ),
});

export type StreamState = v.InferOutput<typeof StreamState>;
