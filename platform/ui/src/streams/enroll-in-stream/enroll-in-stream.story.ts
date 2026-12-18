import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { StudyHubScreenDef } from '../../learning/my-study/study-hub.screen';
import { ViewStreamStoryDef } from '../view-stream/view-stream.story';
import { StreamEnrollScreenDef } from './stream-enroll.screen';
import { StreamEnrolledScreenDef } from './stream-enrolled.screen';
// gen:imports

/**
 * Запись на поток: экран записи с кодовым словом и подтверждение записи.
 * Вход — «Записаться» карточки потока и приглашения; «К потоку» с обоих
 * экранов ведёт в карточку, поэтому связь `leads` на сторис потока. «🎓 Моя
 * учёба» с экрана «✅ Запись прошла» — выход в хаб учёбы, «Главное меню» — в меню
 * беседы (оба — `after` исхода).
 */
export const EnrollInStreamStoryDef = StoryDef.define({
  name: 'enrollInStream',
  label: 'Запись на поток',
  description:
    'Человек записывается на поток: вводит кодовое слово, если оно задано, и получает подтверждение записи с датой начала и группой студентов.',
  hint: 'Запишись на поток, пока идёт набор',
  callers: ['user'],
  goal: 'чтобы попасть на поток и начать учиться',
  start: StreamEnrollScreenDef,
  screens: [
    StreamEnrollScreenDef,
    StreamEnrolledScreenDef,
    // gen:screens
  ],
  outcomes: {
    study: {
      label: 'В мою учёбу',
      description:
        'Человек переходит с экрана «✅ Запись прошла» в свою учёбу.',
      exits: [StreamEnrolledScreenDef.exits.study],
      after: StudyHubScreenDef.at({}),
    },
    mainMenu: {
      label: 'В главное меню',
      description:
        'Человек открывает главное меню с экрана «✅ Запись прошла».',
      exits: [StreamEnrolledScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [ViewStreamStoryDef],
});
