import { UiModuleDef } from 'dmg-ui';
import { DaySummaryNotificationDef } from './my-study/day-summary.notification';
import { MyStudyStoryDef } from './my-study/my-study.story';
import { SessionReminderNotificationDef } from './my-study/session-reminder.notification';
import { SessionTimedOutNotificationDef } from './my-study/session-timed-out.notification';
import { StudyHubScreenDef } from './my-study/study-hub.screen';
import { WaitNoticedNotificationDef } from './my-study/wait-noticed.notification';
import { WeekSummaryNotificationDef } from './my-study/week-summary.notification';
import { ResumeStudyStoryDef } from './resume-study/resume-study.story';
import { StudyStalledTaskPlugDef } from './resume-study/study-stalled-task.plug';
import { ProgramLessonScreenDef } from './shared/program-lesson.screen';
import { ProgramProjectScreenDef } from './shared/program-project.screen';
import { ProgramStepScreenDef } from './shared/program-step.screen';
import { StepDoneScreenDef } from './shared/step-done.screen';
import { StreamProgramScreenDef } from './shared/stream-program.screen';
import { StudyProgressScreenDef } from './shared/study-progress.screen';
import { StudyStepScreenDef } from './shared/study-step.screen';
import { PauseTermScreenDef } from './take-pause/pause-term.screen';
import { TakePauseStoryDef } from './take-pause/take-pause.story';
import { ViewProgramStoryDef } from './view-program/view-program.story';
import { ViewStudentProgressStoryDef } from './view-student-progress/view-student-progress.story';
// gen:imports

/** UI-модуль `learning`: программа модуля для любого читателя и учёба студента. */
export const LearningUiModuleDef = UiModuleDef.define({
  name: 'learning',
  label: 'Моя учёба',
  description:
    'Программа модуля для любого читателя и учёба студента: проекты, уроки и шаги.',
  screens: [
    StreamProgramScreenDef,
    ProgramProjectScreenDef,
    ProgramLessonScreenDef,
    ProgramStepScreenDef,
    StudyHubScreenDef,
    StepDoneScreenDef,
    StudyProgressScreenDef,
    StudyStepScreenDef,
    PauseTermScreenDef,
    // gen:screens
  ],
  stories: [
    ViewProgramStoryDef,
    MyStudyStoryDef,
    ViewStudentProgressStoryDef,
    ResumeStudyStoryDef,
    TakePauseStoryDef,
    // gen:stories
  ],
  notifications: [
    SessionReminderNotificationDef,
    SessionTimedOutNotificationDef,
    WaitNoticedNotificationDef,
    DaySummaryNotificationDef,
    WeekSummaryNotificationDef,
    // gen:notifications
  ],
  plugs: [
    StudyStalledTaskPlugDef,
    // gen:plugs
  ],
});
