import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewProfileStoryDef } from '../../profile/view-profile/view-profile.story';
import { DecideEnrollmentRequestStoryDef } from '../decide-enrollment-request/decide-enrollment-request.story';
import { ReturnRequestScreenDef } from './return-request.screen';
// gen:imports

/**
 * Решение ментора по просьбе ушедшего вернуться: из «📨 Заявки» карточки
 * потока — экран просьбы, принять (возврат с того же шага) или отклонить с
 * причиной. После решения — список заявок (сторис `decideEnrollmentRequest`,
 * связь `leads`). То же решение без этой сторис — на карточке задачи «Мои
 * задачи» (вклад `returnRequestTask`). Своя сторис, а не экран заявки: вход
 * — старт (UI-03), у просьбы другие сведения и другое «Принять».
 */
export const DecideReturnRequestStoryDef = StoryDef.define({
  name: 'decideReturnRequest',
  label: 'Просьба вернуться',
  description:
    'Ментор из списка заявок открывает просьбу ушедшего вернуться в поток и решает: принимает — человек продолжает с того же шага, или отклоняет с причиной, которую он увидит.',
  hint: 'Реши, вернуть ли человека в поток',
  callers: ['user'],
  goal: 'чтобы решить, вернуть ли ушедшего в поток',
  start: ReturnRequestScreenDef,
  screens: [
    ReturnRequestScreenDef,
    // gen:screens
  ],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [
    DecideEnrollmentRequestStoryDef,
    ViewProfileStoryDef,
  ],
});
