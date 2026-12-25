import {
  EditStreamUcDef,
  GetStreamUcDef,
  StreamErrors,
  StreamIdleTermVo,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCardFields } from '../shared/stream-data';
import { TERM_TEXTS } from '../shared/term-data';
import { StreamEditScreenDef } from './stream-edit.screen';

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';

/** Данные примеров: поток идёт, срок по умолчанию. */
const RUNNING = {
  title: 'Fullstack JavaScript — осень',
  idleTermDays: 30,
  canEditEnrollment: true,
  version: 3,
} as const;

/** Срок принят: та же проверка, что у входа `editStream`, не своя копия. */
const idleTerm = (text: string): boolean =>
  v.safeParse(StreamIdleTermVo, text).success;

/** Дни срока в заметке после правки. */
const NoteDays = v.object({
  days: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.description('Срок без занятий в днях — введённый, не строка ввода'),
  ),
});

/**
 * «✏️ Срок без занятий» потока: сколько дней молчания студента до
 * предупреждения ему, а через 2 и ещё 2 дня — ментору и записи «перестал
 * учиться». Ментор потока (организатор, модератор) пишет новый срок
 * сообщением (`30d`, `4w`, от 10d до 90d); правка — `editStream` с версией
 * потока, после неё — снова «✏️ Изменить поток» с заметкой, изменился ли
 * срок; «Назад» беседы — туда же без правки (своей кнопки «Назад» нет, как
 * у экрана срока «⏰ Напомнить позже»). Срок меняется, пока поток не завершён: иначе
 * ввод отключён с причиной домена.
 */
export const StreamIdleTermScreenDef = ScreenDef.define({
  name: 'streamIdleTerm',
  label: '✏️ Срок без занятий',
  description:
    'Срок без занятий потока: сколько дней студент может не заниматься до предупреждения, что ждёт дальше (через 2 дня — ментору, ещё через 2 — запись «перестал учиться»; занятие всё отменяет). Новый срок — сообщением (`30d`, `4w`, от 10d до 90d; неверный — замечание отдельным сообщением, экран на месте); правка — `editStream` с версией потока, после — «Изменить поток» с заметкой «срок изменён» или «не изменился». Пока поток не завершён; у завершённого ввод отключён с причиной.',
  hint: 'Через сколько дней молчания — предупреждение и запись «перестал учиться»',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStreamUcDef],
  data: v.object({
    title: StreamCardFields.title,
    idleTermDays: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Действующий срок без занятий потока в днях'),
    ),
    canEditEnrollment: v.pipe(
      v.boolean(),
      v.description(
        'Человек вправе править поток и поток в наборе или идёт — срок можно менять; иначе ввод отключён с причиной',
      ),
    ),
    version: StreamCardFields.version,
  }),
  actions: {
    write: {
      label: '✍️ Новый срок',
      description:
        'Ментор пишет новый срок сообщением: число и буква — `30d` (дни) или `4w` (недели), от 10d до 90d; неверный срок — замечание отдельным сообщением, экран на месте, ввод ждёт снова. Правка — `editStream` с версией потока; после — «Изменить поток» с заметкой.',
      hint: 'Напиши новый срок сообщением',
      uc: EditStreamUcDef,
      input: v.object({
        idleTerm: v.pipe(
          // Описание и подпись — до преобразования: после него JSON Schema
          // графа их не видит; не `v.trim()` — его она не переводит. Формат
          // срока говорят текст экрана и отказ проверки — подсказки у поля нет.
          F.meaning(
            v.pipe(
              v.string(),
              v.description(
                'Срок без занятий: 30d — тридцать дней, 4w — четыре недели; от 10d до 90d',
              ),
            ),
            { label: 'Срок без занятий', example: '30d' },
          ),
          v.transform((text) => text.trim()),
          v.check(idleTerm, `${TERM_TEXTS.badFormat} Можно от 10d до 90d.`),
        ),
      }),
      to: (): readonly AnyScreenDef[] => [StreamEditScreenDef],
    },
  },
  primary: 'write',
  notes: {
    changed: {
      label: '✅ Срок без занятий: {days} дн.',
      description: 'После правки: срок изменён, «Изменить поток» перед видом.',
      data: NoteDays,
    },
    unchanged: {
      label: 'Срок не изменился: {days} дн.',
      description:
        'После правки тем же сроком: поток не изменён, «Изменить поток» перед видом.',
      data: NoteDays,
    },
  },
  catches: [StreamErrors.IDLE_TERM_CLOSED, StreamErrors.ARCHIVED_READONLY],
  examples: {
    running: {
      label: 'Поток идёт',
      description:
        'Срок по умолчанию — 30 дн.; новый срок — сообщением, «Назад» беседы — к правке потока без правки срока.',
      params: { streamId: STREAM },
      data: RUNNING,
    },
    enrolling: {
      label: 'Идёт набор, свой срок',
      description:
        'Поток в наборе, срок уже свой — 14 дн.; новый срок — сообщением.',
      params: { streamId: STREAM },
      data: { ...RUNNING, idleTermDays: 14 },
    },
    completed: {
      label: 'Поток завершён',
      description:
        'Поток завершён: срок показан, ввод нового отключён с причиной.',
      params: { streamId: STREAM },
      data: { ...RUNNING, canEditEnrollment: false },
    },
  },
});
