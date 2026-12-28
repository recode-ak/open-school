import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ENROLL_EXAMPLE, StreamEnrolledFields } from '../shared/enroll-data';
import {
  GROUP_INVITE_EXAMPLE_URL,
  GROUP_INVITE_TEXTS,
} from '../shared/group-invite-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/**
 * «✅ Запись прошла»: подтверждение записи с названием потока, датой начала и
 * ссылкой школы в группу студентов (`GetGroupInviteUcDef`); заявка в идущий
 * поток — только название и состояние. Адрес открывается по ссылке, из снимка
 * беседы и руками у любого, поэтому данные показываются только по своей записи
 * этого потока (`GetStudentInStreamUcDef`): зачисленной, идущей или заявке.
 */
export const StreamEnrolledScreenDef = ScreenDef.define({
  name: 'streamEnrolled',
  label: '✅ Запись прошла',
  description:
    'Подтверждение записи: название потока, дата начала и ссылка школы в группу студентов — для своей записи этого потока (`GetStudentInStreamUcDef`); у заявки — только название и «ждёт решения».',
  hint: 'Запись прошла: когда начинается учёба и как войти в группу студентов',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [GetStreamUcDef, GetStudentInStreamUcDef, GetGroupInviteUcDef],
  data: v.object(StreamEnrolledFields),
  actions: {
    toStudy: {
      label: '🎓 Моя учёба',
      description:
        'Хаб учёбы — только когда запись своя и учится или зачислена: уводит в учёбу кнопкой меню «🎓 Моя учёба».',
      hint: 'Открыть учёбу: первый шаг и программа модуля',
    },
    joinGroup: {
      label: GROUP_INVITE_TEXTS.button,
      description:
        'Ссылка школы в группу студентов с заявкой — у записи в учёбе; адреса нет (заявка в идущий поток) — кнопки нет.',
      link: 'enrolled.groupInviteUrl',
    },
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
    study: {
      label: 'В мою учёбу',
      description: 'Открываю твою учёбу.',
    },
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    withGroup: {
      label: 'Записан, группа есть',
      description:
        'Живая запись этого потока: название, дата и время начала, место и ссылка школы в группу студентов.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        enrolled: {
          state: 'enrolled',
          title: ENROLL_EXAMPLE.title,
          startDate: ENROLL_EXAMPLE.startDate,
          venue: ENROLL_EXAMPLE.venue,
          groupInviteUrl: GROUP_INVITE_EXAMPLE_URL,
        },
      },
    },
    withoutGroup: {
      label: 'Записан, группы нет',
      description:
        'Живая запись этого потока, ссылки в группу нет: основания нет или школа её не задала.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        enrolled: {
          state: 'enrolled',
          title: ENROLL_EXAMPLE.title,
          startDate: ENROLL_EXAMPLE.startDate,
        },
      },
    },
    accepted: {
      label: 'Принят в идущий поток',
      description:
        'Ментор принял заявку: поток уже идёт, строка «Поток идёт с …» с датой в прошлом, ссылка в группу есть.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        enrolled: {
          state: 'active',
          title: ENROLL_EXAMPLE.title,
          startDate: ENROLL_EXAMPLE.startDate,
          groupInviteUrl: GROUP_INVITE_EXAMPLE_URL,
        },
      },
    },
    groupSilent: {
      label: 'Записан, сервис потоков молчит',
      description:
        'Запись подтверждена, а есть ли вход в группу, неизвестно: «данные не получены» вместо кнопки.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        enrolled: {
          state: 'enrolled',
          title: ENROLL_EXAMPLE.title,
          startDate: ENROLL_EXAMPLE.startDate,
          groupSilent: true,
        },
      },
    },
    requested: {
      label: 'Заявка подана',
      description:
        'Заявка в идущий поток ждёт решения ментора: только название потока, без даты, группы и «Моей учёбы».',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        enrolled: { state: 'requested', title: ENROLL_EXAMPLE.title },
      },
    },
    notEnrolled: {
      label: 'Запись не найдена',
      description:
        'Своей записи этого потока нет (или она отклонена, закрыта) — ни названия, ни ссылки в группу.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {},
    },
  },
});
