import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ENROLL_EXAMPLE } from '../shared/enroll-data';
import { StreamCardScreenDef } from './stream-card.screen';

/**
 * «🚪 Ты покинул учёбу»: прощание после самовыхода — название потока и хвост
 * итога, как у дела «Учёба стоит»; поток в наборе — свой хвост: шагов ещё
 * нет, вернуться — записаться снова. Экран читает только поток: событие
 * `abandoned` уже ушло слушателям домена.
 */
export const StreamLeftScreenDef = ScreenDef.define({
  name: 'streamLeft',
  label: '🚪 Ты покинул учёбу',
  description:
    'Прощание после ухода из потока: прогресс сохранён (в наборе — записаться снова можно, пока идёт набор), дальше — карточка потока или главное меню.',
  hint: 'Уход из потока подтверждён',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(
      v.pipe(
        v.string(),
        v.description('Название потока; нет — поток не прочитан'),
      ),
    ),
    isEnrolling: v.optional(
      F.boolean(
        'Поток в наборе: хвост — записаться снова; нет — поток не прочитан',
      ),
    ),
  }),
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
      data: { streamTitle: ENROLL_EXAMPLE.title, isEnrolling: false },
    },
    leftEnrolling: {
      label: 'Уход из потока в наборе',
      description:
        'Поток ещё в наборе: шагов нет — о прогрессе ни слова; вернуться — записаться снова на карточке, пока идёт набор.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { streamTitle: ENROLL_EXAMPLE.title, isEnrolling: true },
    },
  },
});
