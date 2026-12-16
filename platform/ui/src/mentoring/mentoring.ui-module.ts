import { UiModuleDef } from 'dmg-ui';
import { MentorStreamsScreenDef } from './my-streams/mentor-streams.screen';
import { MyStreamsStoryDef } from './my-streams/my-streams.story';
import { OutcomeDueTaskPlugDef } from './set-student-outcome/outcome-due-task.plug';
import { SetStudentOutcomeStoryDef } from './set-student-outcome/set-student-outcome.story';
import { StudentOutcomeScreenDef } from './set-student-outcome/student-outcome.screen';
import { StudentHistoryScreenDef } from './view-student-history/student-history.screen';
import { ViewStudentHistoryStoryDef } from './view-student-history/view-student-history.story';
// gen:imports

/** UI-модуль `mentoring`: рабочее место ментора — «Мои потоки», итог студента, история шагов. */
export const MentoringUiModuleDef = UiModuleDef.define({
  name: 'mentoring',
  label: 'Менторинг',
  description:
    'Рабочее место ментора: его потоки списком, итог студента, история шагов студента.',
  screens: [
    MentorStreamsScreenDef,
    StudentOutcomeScreenDef,
    StudentHistoryScreenDef,
    // gen:screens
  ],
  stories: [
    MyStreamsStoryDef,
    SetStudentOutcomeStoryDef,
    ViewStudentHistoryStoryDef,
    // gen:stories
  ],
  notifications: [
    // gen:notifications
  ],
  plugs: [
    OutcomeDueTaskPlugDef,
    // gen:plugs
  ],
});
