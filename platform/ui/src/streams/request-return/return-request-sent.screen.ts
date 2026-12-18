import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamTitle } from '../shared/inactivity-data';
import {
  RETURN_REQUEST_EXAMPLE,
  RETURN_REQUEST_TEXTS,
} from '../shared/return-request-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/**
 * «Просьба отправлена» (SC-4 п. 3): кто решает и что бот напишет, поток по
 * названию (`GetStreamUcDef`; не прочитался — без него); двери — карточка
 * потока и главное меню.
 */
export const ReturnRequestSentScreenDef = ScreenDef.define({
  name: 'returnRequestSent',
  label: '📨 Просьба отправлена',
  description:
    'Просьба вернуться отправлена ментору: бот напишет, когда он решит; дальше — карточка потока или главное меню.',
  hint: 'Просьба отправлена ментору',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStreamUcDef],
  data: v.object({ streamTitle: v.optional(StreamTitle) }),
  actions: {
    toStream: {
      label: RETURN_REQUEST_TEXTS.toStream,
      description: 'Карточка потока: на ней видно, что просьба ждёт.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню и выбрать другой раздел',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    sent: {
      label: 'Просьба отправлена',
      description: 'Просьба ушла ментору: поток по названию и две двери.',
      params: { streamId: RETURN_REQUEST_EXAMPLE.streamId },
      data: { streamTitle: RETURN_REQUEST_EXAMPLE.streamTitle },
    },
  },
});
