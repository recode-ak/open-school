import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ENROLL_EXAMPLE } from '../shared/enroll-data';
import { StreamCardScreenDef } from './stream-card.screen';

/**
 * «Вы покинули учёбу»: прощание после самовыхода с карточки потока. Экран
 * ничего не читает — прогресс сохранён, а событие `abandoned` уже ушло
 * слушателям домена.
 */
export const StreamLeftScreenDef = ScreenDef.define({
  name: 'streamLeft',
  label: '🚪 Вы покинули учёбу',
  description:
    'Прощание после ухода из потока: прогресс сохранён, дальше — карточка потока или главное меню.',
  hint: 'Уход из потока подтверждён',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [],
  data: v.object({}),
  actions: {
    toStream: {
      label: 'К потоку',
      description:
        'Возврат в карточку потока — для входа по ссылке, когда пути назад нет.',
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
    left: {
      label: 'Уход из потока',
      description: 'Человек сам покинул учёбу: прогресс сохранён.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {},
    },
  },
});
