import { LearningUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { DaySummaryView } from './my-study/day-summary.view';
import { SessionReminderView } from './my-study/session-reminder.view';
import { SessionTimedOutView } from './my-study/session-timed-out.view';
import { StudyHubView } from './my-study/study-hub.view';
import { WaitNoticedView } from './my-study/wait-noticed.view';
import { WeekSummaryView } from './my-study/week-summary.view';
import { ProgramLessonView } from './shared/program-lesson.view';
import { ProgramProjectView } from './shared/program-project.view';
import { ProgramStepView } from './shared/program-step.view';
import { StepDoneView } from './shared/step-done.view';
import { StreamProgramView } from './shared/stream-program.view';
import { StudyProgressView } from './shared/study-progress.view';
import { StudyStepView } from './shared/study-step.view';
import { PauseTermView } from './take-pause/pause-term.view';
// gen:imports

/** Представления модуля `learning` в канале `chat`. */
export const learningChatViews = ChatViews.of(LearningUiModuleDef, [
  StreamProgramView,
  ProgramProjectView,
  ProgramLessonView,
  ProgramStepView,
  StudyHubView,
  StudyProgressView,
  SessionReminderView,
  SessionTimedOutView,
  DaySummaryView,
  WeekSummaryView,
  StepDoneView,
  StudyStepView,
  PauseTermView,
  WaitNoticedView,
  // gen:views
]);
