import { GetCourseUcDef, GetModuleUcDef } from '@o-scl/domain/course/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { ListUserWishesUcDef } from '@o-scl/domain/wish/contract';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  COMMUNITY_LINK_LABEL,
  PersonContactExample,
  PersonContactVo,
} from '../../profile/shared/person-data';
import { StreamEnrollScreenDef } from '../../streams/enroll-in-stream/stream-enroll.screen';
import { WishScreenFields, WishTargetId } from '../shared/wish-data';
import { CourseWishScreenDef } from '../wish-course/course-wish.screen';
import { ModuleWishScreenDef } from '../wish-module/module-wish.screen';
import { InviteTargetKind, StreamStart } from './invite-data';

const STREAM_ID = '5c1f7a40-2b8e-4d6a-9f13-7e0c4b2a8d11';
const COURSE_ID = '0b9d3a52-6f0e-4c1c-9d58-2f4f0e1a7a01';
const MODULE_ID = '8e4c2d17-3a59-4b0f-a6d2-1c7e9f3b5a22';
const START = 1796126400000;

/** Ментор с ником и без ника: `uuid` — человек для связи, не поток. */
const ALIYA = {
  uuid: '5c1f7a40-2b8e-4d6a-9f13-7e0c4b2a8d21',
  name: 'Алия Нурланова',
  nick: 'aliya_mentor',
  nameSource: 'given',
} as const;
const DANIYAR = {
  uuid: '5c1f7a40-2b8e-4d6a-9f13-7e0c4b2a8d22',
  name: 'Данияр Касенов',
  nameSource: 'given',
} as const;

/**
 * Приглашение на поток: открывается ссылкой уведомления. Данные читаются при
 * открытии, поэтому набор, ментор и право отмены — свежие.
 */
export const StreamInviteScreenDef = ScreenDef.define({
  name: 'streamInvite',
  label: 'Приглашение на поток',
  description:
    'Поток, на который открыт набор для желающего: цель, старт, ментор, запись и отмена желания. Отказ чтения ника — экран как без ника у ментора.',
  hint: 'Открылся набор на поток — запишись или отмени желание',
  params: v.strictObject({
    streamId: WishTargetId('Поток'),
    kind: InviteTargetKind,
    targetId: WishTargetId('Курс или модуль цели желания'),
  }),
  reads: [
    GetStreamUcDef,
    GetCourseUcDef,
    GetModuleUcDef,
    GetUsersByIdsUcDef,
    GetTelegramNicksUcDef,
    ListUserWishesUcDef,
  ],
  data: v.object({
    kind: InviteTargetKind,
    title: v.pipe(v.string(), v.description('Название курса или модуля цели')),
    stream: v.pipe(v.string(), v.description('Название потока')),
    start: StreamStart,
    requiresEnrollmentKey: v.pipe(
      v.boolean(),
      v.description('Для записи нужен ключ набора, его выдаёт ментор'),
    ),
    isEnrolling: v.pipe(
      v.boolean(),
      v.description('Поток в наборе — запись открыта сразу'),
    ),
    acceptsEntry: v.pipe(
      v.boolean(),
      v.description(
        'Поток в наборе или идёт — вход открыт; в идущем вход заявкой, решает ментор',
      ),
    ),
    mentor: v.pipe(
      v.optional(PersonContactVo),
      v.description('Ментор потока; нет — профиля нет'),
    ),
    canCancel: WishScreenFields.canCancel,
  }),
  actions: {
    community: {
      label: COMMUNITY_LINK_LABEL,
      description:
        'Ссылка на группу сообщества школы: связь с ментором без ника в Telegram; у ментора с ником кнопки нет.',
      link: 'mentor.communityUrl',
    },
    enroll: {
      label: '📝 Записаться',
      description:
        'Открывает экран записи на поток; доступно, пока поток в наборе или идёт.',
      hint: 'Запишись на поток, пока набор открыт',
      to: (): readonly AnyScreenDef[] => [StreamEnrollScreenDef],
    },
    cancelWish: {
      label: '🗑️ Отменить желание',
      description:
        'Открывает экран желания цели, где желание отменяется; доступно при активном желании.',
      hint: 'Передумал — желание снимается на экране желания',
      to: (): readonly AnyScreenDef[] => [
        CourseWishScreenDef,
        ModuleWishScreenDef,
      ],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню',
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
    course: {
      label: 'Курс, нужен ключ',
      description: 'Набор открыт, ключ нужен, у ментора есть ник.',
      params: { streamId: STREAM_ID, kind: 'course', targetId: COURSE_ID },
      data: {
        kind: 'course',
        title: 'JavaScript с нуля',
        stream: 'JS-1 осень',
        start: START,
        requiresEnrollmentKey: true,
        isEnrolling: true,
        acceptsEntry: true,
        mentor: PersonContactExample.of(ALIYA),
        canCancel: true,
      },
    },
    module: {
      label: 'Модуль, запись свободная',
      description: 'Набор открыт, ключа нет, у ментора нет ника.',
      params: { streamId: STREAM_ID, kind: 'module', targetId: MODULE_ID },
      data: {
        kind: 'module',
        title: 'Основы TypeScript',
        stream: 'TS-2 зима',
        start: START,
        requiresEnrollmentKey: false,
        isEnrolling: true,
        acceptsEntry: true,
        mentor: PersonContactExample.of(DANIYAR),
        canCancel: true,
      },
    },
    temporary: {
      label: 'Ментор с временным именем',
      description: 'Ментор ещё не указал имя: показано как есть — «Без имени».',
      params: { streamId: STREAM_ID, kind: 'course', targetId: COURSE_ID },
      data: {
        kind: 'course',
        title: 'JavaScript с нуля',
        stream: 'JS-1 осень',
        start: START,
        requiresEnrollmentKey: true,
        isEnrolling: true,
        acceptsEntry: true,
        mentor: PersonContactExample.of({
          ...ALIYA,
          name: 'Алия',
          nameSource: 'default',
        }),
        canCancel: true,
      },
    },
    noMentor: {
      label: 'Без ментора и отмены',
      description: 'Профиля ментора нет, активного желания нет.',
      params: { streamId: STREAM_ID, kind: 'course', targetId: COURSE_ID },
      data: {
        kind: 'course',
        title: 'JavaScript с нуля',
        stream: 'JS-1 осень',
        start: START,
        requiresEnrollmentKey: false,
        isEnrolling: true,
        acceptsEntry: true,
        canCancel: false,
      },
    },
    running: {
      label: 'Поток идёт',
      description:
        'Поток уже идёт: «Записаться» доступна, запись по заявке — решит ментор.',
      params: { streamId: STREAM_ID, kind: 'course', targetId: COURSE_ID },
      data: {
        kind: 'course',
        title: 'JavaScript с нуля',
        stream: 'JS-1 осень',
        start: START,
        requiresEnrollmentKey: true,
        isEnrolling: false,
        acceptsEntry: true,
        mentor: PersonContactExample.of(ALIYA),
        canCancel: true,
      },
    },
    closed: {
      label: 'Набор закрыт',
      description: 'Поток завершён или в архиве — «Записаться» отключено.',
      params: { streamId: STREAM_ID, kind: 'course', targetId: COURSE_ID },
      data: {
        kind: 'course',
        title: 'JavaScript с нуля',
        stream: 'JS-1 осень',
        start: START,
        requiresEnrollmentKey: true,
        isEnrolling: false,
        acceptsEntry: false,
        mentor: PersonContactExample.of(ALIYA),
        canCancel: true,
      },
    },
  },
});
