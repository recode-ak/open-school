import {
  EditStreamUcDef,
  GetStreamEnrollmentKeyUcDef,
  GetStreamUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, fieldLong, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCardFields } from '../shared/stream-data';
import { START_INPUT } from '../shared/stream-start';
import { StreamCardScreenDef } from './stream-card.screen';
import { StreamIdleTermScreenDef } from './stream-idle-term.screen';

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';

/** Старт потока примеров: 01.09.2026 19:00 по Уральску (UTC+5). */
const START = Date.UTC(2026, 8, 1, 14);

/** Поля правки примеров. */
const EDIT = {
  title: 'Fullstack JavaScript — осень',
  description:
    'Девять недель практики: от синтаксиса до первого проекта в команде.',
  startDate: START,
  venue: 'ул. Щукина, 5',
  canEditDescription: true,
  canEditEnrollment: true,
  isEnrolling: true,
  version: 3,
} as const;

/**
 * Правка потока (D-72, D-57): форма описания (название, место, тексты) и две
 * формы замков — дата старта (только в наборе) и кодовое слово (в наборе и
 * пока поток идёт); срок без занятий — свой экран (в наборе и пока поток
 * идёт). Карточка ведёт сюда одной кнопкой «✏️ Изменить»; после правки —
 * снова карточка. Права — из ответа `GetStreamUcDef`, версия потока — во всех
 * формах. Ответ правки потерян — отказ на форме, введённое цело: значений
 * экран не показывает, и текст шлёт на карточку; у «Убрать слово» формы нет —
 * то же заметкой.
 *
 * @see ../../../../../frontend/streams/logic/src/view-stream/stream-edit.scode.test.ts
 */
export const StreamEditScreenDef = ScreenDef.define({
  name: 'streamEdit',
  label: '✏️ Изменить поток',
  description:
    'Что можно изменить в потоке и как: «Описание» — название, место, описание, цель, результат, правила, аудитория и «Дополнительно»; «Дата старта» — только пока идёт набор, «Кодовое слово» — пока поток идёт (иначе форма отключена с причиной); «Убрать слово» — снимает заданное слово после подтверждения; «Срок без занятий» — экран срока, пока поток не завершён (иначе кнопка отключена с причиной). Данные — `GetStreamUcDef` (поля, права, версия) и слово `GetStreamEnrollmentKeyUcDef`; после правки — карточка потока.',
  hint: 'Изменить описание, дату старта, кодовое слово или срок без занятий потока',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStreamUcDef, GetStreamEnrollmentKeyUcDef],
  data: v.object({
    title: StreamCardFields.title,
    description: StreamCardFields.description,
    startDate: StreamCardFields.startDate,
    venue: StreamCardFields.venue,
    goal: StreamCardFields.goal,
    result: StreamCardFields.result,
    rules: StreamCardFields.rules,
    targetAudience: StreamCardFields.targetAudience,
    additional: StreamCardFields.additional,
    enrollmentKey: StreamCardFields.enrollmentKey,
    canEditDescription: StreamCardFields.canEditDescription,
    canEditEnrollment: StreamCardFields.canEditEnrollment,
    isEnrolling: StreamCardFields.isEnrolling,
    version: StreamCardFields.version,
  }),
  actions: {
    editDescription: {
      label: '✏️ Описание',
      description:
        'Правка названия, места и текстов потока: описание, цель, результат, правила, аудитория, дополнительно.',
      hint: 'Название, место, описание, цель, результат, правила, аудитория и «Дополнительно»',
      uc: EditStreamUcDef,
      fields: [
        'title',
        'venue',
        { name: 'description', show: [fieldLong()] },
        { name: 'goal', show: [fieldLong()] },
        { name: 'result', show: [fieldLong()] },
        { name: 'rules', show: [fieldLong()] },
        { name: 'targetAudience', show: [fieldLong()] },
        { name: 'additional', show: [fieldLong()] },
      ],
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    editStart: {
      label: '✏️ Дата старта',
      description:
        'Правка даты и времени старта потока; только пока идёт набор.',
      hint: 'Дата и время старта — пока идёт набор',
      uc: EditStreamUcDef,
      fields: [{ name: 'startDate', schema: v.optional(START_INPUT) }],
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    editKey: {
      label: '✏️ Кодовое слово',
      description:
        'Правка кодового слова потока; пока идёт набор и пока поток идёт, после завершения — отключена.',
      hint: 'Кодовое слово — пока поток идёт',
      uc: EditStreamUcDef,
      fields: ['enrollmentKey'],
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    clearKey: {
      label: '🗑️ Убрать слово',
      description:
        'Убирает кодовое слово потока после подтверждения; пока поток в наборе или идёт, после завершения — отключена. Слово больше не понадобится при записи.',
      hint: 'Убрать кодовое слово — оно больше не понадобится при записи',
      uc: EditStreamUcDef,
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
      confirm: {
        label: 'Убрать кодовое слово?',
        description: 'Слово больше не понадобится при записи.',
      },
    },
    editIdleTerm: {
      label: '✏️ Срок без занятий',
      description:
        'Экран срока без занятий потока: через сколько дней молчания студенту — предупреждение, а затем запись «перестал учиться»; пока поток в наборе или идёт, после завершения — отключена с причиной.',
      hint: 'Через сколько дней молчания — предупреждение и запись «перестал учиться»',
      to: (): readonly AnyScreenDef[] => [StreamIdleTermScreenDef],
    },
    toCard: {
      label: '⬅️ К потоку',
      description: 'Карточка потока без правки.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  catches: [
    { error: StreamErrors.START_IN_PAST, field: 'startDate' },
    { error: StreamErrors.TITLE_TAKEN, field: 'title' },
    StreamErrors.ENROLLMENT_FIELDS_LOCKED,
    StreamErrors.ENROLLMENT_KEY_CLOSED,
    StreamErrors.ARCHIVED_READONLY,
    { error: CoreErrors.SERVICE_UNAVAILABLE, form: true },
    { error: CoreErrors.SERVER_INTERNAL, form: true },
  ],
  notes: {
    unsure: {
      label: '{reason}',
      description:
        'Ответ «Убрать слово» потерян: убрано ли слово, неизвестно. Экран перечитан, проверить — на карточке потока.',
      data: v.object({
        reason: v.pipe(
          v.string(),
          v.description('Что случилось и где посмотреть, изменился ли поток'),
        ),
      }),
    },
  },
  examples: {
    enrolling: {
      label: 'Идёт набор',
      description:
        'Можно править всё: «✏️ Описание», «✏️ Дата старта», «✏️ Кодовое слово», «🗑️ Убрать слово» и «✏️ Срок без занятий»; слово задано.',
      params: { streamId: STREAM },
      data: { ...EDIT, enrollmentKey: 'зимний-набор' },
    },
    started: {
      label: 'Поток идёт',
      description:
        'Набор закрыт: «✏️ Описание», «✏️ Кодовое слово», «🗑️ Убрать слово» и «✏️ Срок без занятий» доступны, «✏️ Дата старта» отключена с причиной.',
      params: { streamId: STREAM },
      data: { ...EDIT, isEnrolling: false, enrollmentKey: 'зимний-набор' },
    },
    completed: {
      label: 'Поток завершён',
      description:
        'Поток завершён: «✏️ Описание» доступно, «✏️ Дата старта», «✏️ Кодовое слово», «🗑️ Убрать слово» и «✏️ Срок без занятий» отключены с причиной.',
      params: { streamId: STREAM },
      data: {
        ...EDIT,
        isEnrolling: false,
        canEditEnrollment: false,
        enrollmentKey: 'зимний-набор',
      },
    },
  },
});
