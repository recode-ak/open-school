import {
  GetGroupStandingUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { ENROLL_EXAMPLE } from '../shared/enroll-data';
import { StreamCardScreenDef } from './stream-card.screen';

/**
 * «🚪 Ты покинул учёбу»: прощание после самовыхода — название потока и хвост
 * итога, как у задачи «Учёба стоит»; поток в наборе — свой хвост: шагов ещё
 * нет, вернуться — записаться снова. Основания остаться в группе студентов
 * нет (`getGroupStanding`, читается после ухода) — строка о группе: бот
 * выводит из неё. Сервис потоков промолчал — так и сказано на месте потока и
 * группы. Событие `abandoned` уже ушло слушателям домена.
 */
export const StreamLeftScreenDef = ScreenDef.define({
  name: 'streamLeft',
  label: '🚪 Ты покинул учёбу',
  description:
    'Прощание после ухода из потока: прогресс сохранён (в наборе — записаться снова можно, пока идёт набор), без основания остаться в группе студентов — строка о выводе из неё; дальше — карточка потока или главное меню.',
  hint: 'Уход из потока подтверждён',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStreamUcDef, GetGroupStandingUcDef],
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
    streamSilent: silentFlag('какой это поток и идёт ли набор'),
    leavesGroup: v.optional(
      F.boolean(
        'Основания остаться в группе студентов нет — строка о выводе из группы; нет поля — основание не прочитано',
      ),
    ),
    groupSilent: silentFlag('есть ли основание остаться в группе'),
  }),
  actions: {
    toStream: {
      label: '📋 К потоку',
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
      description:
        'Человек сам покинул учёбу: прогресс сохранён; других оснований остаться в группе студентов нет — строка о выводе из неё.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        streamTitle: ENROLL_EXAMPLE.title,
        isEnrolling: false,
        leavesGroup: true,
      },
    },
    leftWithBasis: {
      label: 'Уход, основание в группе осталось',
      description:
        'Человек учится в другом потоке (или есть другое основание): строки о группе нет.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        streamTitle: ENROLL_EXAMPLE.title,
        isEnrolling: false,
        leavesGroup: false,
      },
    },
    leftEnrolling: {
      label: 'Уход из потока в наборе',
      description:
        'Поток ещё в наборе: шагов нет — о прогрессе ни слова; вернуться — записаться снова на карточке, пока идёт набор; оснований остаться в группе нет — строка о выводе.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        streamTitle: ENROLL_EXAMPLE.title,
        isEnrolling: true,
        leavesGroup: true,
      },
    },
    leftSilent: {
      label: 'Уход, сервис потоков молчит',
      description:
        'Уход записан, а поток и основание остаться в группе неизвестны: «данные не получены»; о прогрессе ни слова — в наборе его нет.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { streamSilent: true, groupSilent: true },
    },
  },
});
