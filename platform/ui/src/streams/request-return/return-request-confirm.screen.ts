import {
  GetStudentInStreamUcDef,
  RequestReturnUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  RETURN_REQUEST_EXAMPLE,
  RETURN_REQUEST_TEXTS,
} from '../shared/return-request-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { ReturnRequestSentScreenDef } from './return-request-sent.screen';

/**
 * Подтверждение просьбы вернуться — один экран на оба входа: кнопка карточки
 * потока (переход) и кнопка-ссылка сообщения «перестал учиться» (действие
 * уведомления — одно нажатие без подтверждения, spec § 6). Своя запись — из
 * `GetStudentInStreamUcDef` (та же, что у карточки); кнопка просьбы — только
 * у ушедшей записи без ждущей просьбы. Отказы команды (гонка) — заметкой
 * текстом отказа (SC-4 п. 5), экран остаётся и перечитывается.
 */
export const ReturnRequestConfirmScreenDef = ScreenDef.define({
  name: 'returnRequestConfirm',
  label: RETURN_REQUEST_TEXTS.confirmTitle,
  description:
    'Подтверждение просьбы ушедшего вернуться в поток: что будет — ментор решит, примет — продолжишь с того же шага; «Попроситься обратно» шлёт просьбу, «К потоку» — карточка потока.',
  hint: 'Ментор получит просьбу и решит',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStudentInStreamUcDef],
  data: v.object({
    studentId: v.optional(
      F.uuid(
        'своей ушедшей записи без ждущей просьбы — адрес просьбы; иначе поля нет',
      ),
    ),
  }),
  actions: {
    request: {
      label: RETURN_REQUEST_TEXTS.button,
      description:
        'Шлёт просьбу вернуться (`requestReturn`): ментору приходит дело, человек видит «Просьба отправлена»; видна у своей ушедшей записи без ждущей просьбы.',
      hint: 'Ментор получит просьбу и решит',
      uc: RequestReturnUcDef,
      to: (): readonly AnyScreenDef[] => [ReturnRequestSentScreenDef],
    },
    toStream: {
      label: RETURN_REQUEST_TEXTS.toStream,
      description: 'Карточка потока — без просьбы.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  primary: 'request',
  notes: {
    pending: {
      label: StudentErrors.RETURN_PENDING.label,
      description: 'Гонка: просьба уже отправлена — кнопка уходит.',
    },
    closed: {
      label: StudentErrors.RETURN_REQUEST_CLOSED.label,
      description: 'Гонка: поток завершили, пока человек решал.',
    },
    studying: {
      label: StudentErrors.STUDYING_THIS_STREAM.label,
      description: 'Гонка: ментор уже вернул человека в поток.',
    },
  },
  catches: [
    StudentErrors.RETURN_PENDING,
    StudentErrors.RETURN_REQUEST_CLOSED,
    StudentErrors.STUDYING_THIS_STREAM,
    StudentErrors.NOT_ABANDONED,
    StudentErrors.NOT_FOUND,
  ],
  examples: {
    confirm: {
      label: 'Подтверждение',
      description:
        'Ушедший из идущего потока: текст подтверждения, «Попроситься обратно» и «К потоку».',
      params: { streamId: RETURN_REQUEST_EXAMPLE.streamId },
      data: { studentId: RETURN_REQUEST_EXAMPLE.studentId },
    },
  },
});
