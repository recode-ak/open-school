import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewProfileStoryDef } from '../../profile/view-profile/view-profile.story';
import { DecideReturnRequestStoryDef } from '../decide-return-request/decide-return-request.story';
import { ViewStreamStoryDef } from '../view-stream/view-stream.story';
import { EnrollmentRequestScreenDef } from './enrollment-request.screen';
import { EnrollmentRequestsScreenDef } from './enrollment-requests.screen';
// gen:imports

/**
 * Решение по заявке в идущий поток: ментор открывает список заявок с карточки
 * потока, заявку из списка, принимает её или отклоняет с причиной. После
 * решения — список заявок; к карточке потока — связь `leads` на её сторис. То
 * же решение без этой сторис — на карточке задачи «Мои задачи» (вклад
 * `enrollmentRequestTask`). Строка просьбы ушедшего вернуться в том же списке
 * ведёт в сторис `decideReturnRequest`.
 */
export const DecideEnrollmentRequestStoryDef = StoryDef.define({
  name: 'decideEnrollmentRequest',
  label: 'Заявка в поток',
  description:
    'Ментор с карточки потока открывает список заявок и решает, пускать ли человека в идущий поток: принимает заявку с подтверждением или отклоняет её, указав причину, которую увидит заявитель.',
  hint: 'Реши, принять ли заявку в идущий поток',
  callers: ['user'],
  goal: 'чтобы решить, пускать ли человека в идущий поток',
  start: EnrollmentRequestsScreenDef,
  screens: [
    EnrollmentRequestsScreenDef,
    EnrollmentRequestScreenDef,
    // gen:screens
  ],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [
    ViewStreamStoryDef,
    ViewProfileStoryDef,
    DecideReturnRequestStoryDef,
  ],
});
