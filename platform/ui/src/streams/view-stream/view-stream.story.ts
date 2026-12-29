import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewProgramStoryDef } from '../../learning/view-program/view-program.story';
import { MyStreamsStoryDef } from '../../mentoring/my-streams/my-streams.story';
import { ReadScopeReviewsStoryDef } from '../../peer-review/read-scope-reviews/read-scope-reviews.story';
import { ViewProfileStoryDef } from '../../profile/view-profile/view-profile.story';
import { ChooseNextStoryDef } from '../choose-next/choose-next.story';
import { DecideEnrollmentRequestStoryDef } from '../decide-enrollment-request/decide-enrollment-request.story';
import { EnrollInStreamStoryDef } from '../enroll-in-stream/enroll-in-stream.story';
import { RequestReturnStoryDef } from '../request-return/request-return.story';
import { ViewStreamStudentsStoryDef } from '../view-stream-students/view-stream-students.story';
import { StreamCardScreenDef } from './stream-card.screen';
import { StreamDetailsScreenDef } from './stream-details.screen';
import { StreamEditScreenDef } from './stream-edit.screen';
import { StreamIdleTermScreenDef } from './stream-idle-term.screen';
import { StreamLeftScreenDef } from './stream-left.screen';
import { StreamRecordsScreenDef } from './stream-records.screen';
import { StudentReportsScreenDef } from './student-reports.screen';
// gen:imports

/**
 * Карточка потока и его детали. «Мои потоки» — переход в сторис `myStreams`, «Главное меню» —
 * переход в меню беседы. Студенты, запись, отзывы, «Что дальше?», программа и уход — переходы
 * в другие сторис (`leads`) или на экран этой.
 */
export const ViewStreamStoryDef = StoryDef.define({
  name: 'viewStream',
  label: 'Поток',
  description:
    'Человек смотрит поток: описание, ментора, старт, студентов, отзывы и программу модуля; записывается, покидает учёбу, переходит к программе, а ментор запускает поток, завершает его и отправляет в архив.',
  hint: 'Узнай о потоке всё и запишись на него',
  callers: ['user'],
  goal: 'чтобы решить, идти ли на поток, или управлять своим потоком',
  start: StreamCardScreenDef,
  screens: [
    StreamCardScreenDef,
    StreamDetailsScreenDef,
    StreamLeftScreenDef,
    StreamEditScreenDef,
    StreamIdleTermScreenDef,
    StreamRecordsScreenDef,
    StudentReportsScreenDef,
    // gen:screens
  ],
  outcomes: {
    mainMenu: {
      label: 'В главное меню',
      description:
        'Человек открывает главное меню из карточки потока или после ухода из него.',
      exits: [
        StreamCardScreenDef.exits.mainMenu,
        StreamLeftScreenDef.exits.mainMenu,
      ],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [
    ReadScopeReviewsStoryDef,
    EnrollInStreamStoryDef,
    ChooseNextStoryDef,
    ViewProgramStoryDef,
    ViewStreamStudentsStoryDef,
    DecideEnrollmentRequestStoryDef,
    RequestReturnStoryDef,
    MyStreamsStoryDef,
    ViewProfileStoryDef,
  ],
});
