import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewStreamStoryDef } from '../view-stream/view-stream.story';
import { ReturnRequestConfirmScreenDef } from './return-request-confirm.screen';
import { ReturnRequestSentScreenDef } from './return-request-sent.screen';
// gen:imports

/**
 * Просьба ушедшего вернуться в свой идущий поток: подтверждение (вход — с
 * карточки потока и из сообщения «перестал учиться»), затем «Просьба
 * отправлена». Решает ментор — сторис `decideReturnRequest` и задача «Моих
 * задач». К карточке потока — связь `leads`.
 */
export const RequestReturnStoryDef = StoryDef.define({
  name: 'requestReturn',
  label: 'Попроситься обратно',
  description:
    'Ушедший из идущего потока просится обратно без письма ментору: подтверждает просьбу и видит, что она отправлена; ментор примет — продолжит с того же шага.',
  hint: 'Попроситься обратно в свой поток',
  callers: ['user'],
  goal: 'чтобы вернуться в свой поток без письма ментору',
  start: ReturnRequestConfirmScreenDef,
  screens: [
    ReturnRequestConfirmScreenDef,
    ReturnRequestSentScreenDef,
    // gen:screens
  ],
  outcomes: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Просьба отправлена, человек открывает главное меню.',
      exits: [ReturnRequestSentScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [ViewStreamStoryDef],
});
