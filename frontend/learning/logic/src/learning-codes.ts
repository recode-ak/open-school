import {
  DaySummaryNotificationDef,
  LearningUiModuleDef,
  PauseTermScreenDef,
  ProgramLessonScreenDef,
  ProgramProjectScreenDef,
  ProgramStepScreenDef,
  SessionReminderNotificationDef,
  SessionTimedOutNotificationDef,
  StepDoneScreenDef,
  StreamProgramScreenDef,
  StudyHubScreenDef,
  StudyProgressScreenDef,
  StudyStalledTaskPlugDef,
  StudyStepScreenDef,
  WaitNoticedNotificationDef,
  WeekSummaryNotificationDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
// gen:imports

/** Реестр кода модуля `learning`. */
export const learningCodes = (): CodeLoaders =>
  CodeLoaders.of(LearningUiModuleDef, [
    CodeLoader.screen(
      StreamProgramScreenDef,
      async () =>
        new (
          await import('./shared/stream-program.scode')
        ).StreamProgramScreenCode(),
    ),
    CodeLoader.screen(
      ProgramProjectScreenDef,
      async () =>
        new (
          await import('./shared/program-project.scode')
        ).ProgramProjectScreenCode(),
    ),
    CodeLoader.screen(
      ProgramLessonScreenDef,
      async () =>
        new (
          await import('./shared/program-lesson.scode')
        ).ProgramLessonScreenCode(),
    ),
    CodeLoader.screen(
      ProgramStepScreenDef,
      async () =>
        new (
          await import('./shared/program-step.scode')
        ).ProgramStepScreenCode(),
    ),
    CodeLoader.screen(
      StudyHubScreenDef,
      async () =>
        new (await import('./my-study/study-hub.scode')).StudyHubScreenCode(),
    ),
    CodeLoader.screen(
      StudyProgressScreenDef,
      async () =>
        new (
          await import('./shared/study-progress.scode')
        ).StudyProgressScreenCode(),
    ),
    CodeLoader.screen(
      StepDoneScreenDef,
      async () =>
        new (await import('./shared/step-done.scode')).StepDoneScreenCode(),
    ),
    CodeLoader.notification(
      DaySummaryNotificationDef,
      async () =>
        new (
          await import('./my-study/day-summary.ncode')
        ).DaySummaryNotificationCode(),
    ),
    CodeLoader.notification(
      WeekSummaryNotificationDef,
      async () =>
        new (
          await import('./my-study/week-summary.ncode')
        ).WeekSummaryNotificationCode(),
    ),
    CodeLoader.notification(
      SessionReminderNotificationDef,
      async () =>
        new (
          await import('./my-study/session-reminder.ncode')
        ).SessionReminderNotificationCode(),
    ),
    CodeLoader.notification(
      SessionTimedOutNotificationDef,
      async () =>
        new (
          await import('./my-study/session-timed-out.ncode')
        ).SessionTimedOutNotificationCode(),
    ),
    CodeLoader.screen(
      StudyStepScreenDef,
      async () =>
        new (await import('./shared/study-step.scode')).StudyStepScreenCode(),
    ),
    CodeLoader.plug(
      StudyStalledTaskPlugDef,
      async () =>
        new (
          await import('./resume-study/study-stalled-task.pcode')
        ).StudyStalledTaskPlugCode(),
    ),
    CodeLoader.screen(
      PauseTermScreenDef,
      async () =>
        new (
          await import('./take-pause/pause-term.scode')
        ).PauseTermScreenCode(),
    ),
    CodeLoader.notification(
      WaitNoticedNotificationDef,
      async () =>
        new (
          await import('./my-study/wait-noticed.ncode')
        ).WaitNoticedNotificationCode(),
    ),
    // gen:codes
  ]);
