import { GetCourseUcDef, GetModuleUcDef } from '@o-scl/domain/course/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { WishEvents } from '@o-scl/domain/wish/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { InviteTargetKind } from './invite-data';
import { StreamInviteScreenDef } from './stream-invite.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  userId: '00000000-0000-4000-8000-0000000e0101',
  telegramId: 100000001,
  streamId: '00000000-0000-4000-8000-0000000e0102',
  targetKind: 'course',
  courseId: '00000000-0000-4000-8000-0000000e0103',
};

/** Желающий узнаёт, что открылся набор на поток по его цели; детали — на экране. */
export const WishInvitedNotificationDef = NotificationDef.define({
  name: 'wishInvited',
  label: 'Открылся набор',
  description:
    'Желающему сообщают, что открыт набор на поток по цели его желания.',
  event: WishEvents.invited,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef, GetCourseUcDef, GetModuleUcDef],
  data: v.object({
    kind: InviteTargetKind,
    title: v.pipe(v.string(), v.description('Название курса или модуля цели')),
    stream: v.pipe(v.string(), v.description('Название потока')),
  }),
  links: () => [StreamInviteScreenDef],
  examples: {
    course: {
      label: 'Курс',
      description: 'Открыт набор на курс, который человек хочет пройти.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        kind: 'course',
        title: 'JavaScript с нуля',
        stream: 'JS-1 осень',
      },
    },
    module: {
      label: 'Модуль',
      description: 'Открыт набор на модуль, который человек хочет пройти.',
      payload: {
        userId: '00000000-0000-4000-8000-0000000e0101',
        telegramId: 100000001,
        streamId: '00000000-0000-4000-8000-0000000e0102',
        targetKind: 'module',
        moduleId: '00000000-0000-4000-8000-0000000e0104',
      },
      data: { kind: 'module', title: 'Основы TypeScript', stream: 'TS-2 зима' },
    },
  },
});
