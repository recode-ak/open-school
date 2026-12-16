import {
  MentoringUiModuleDef,
  MentorStreamsScreenDef,
  OutcomeDueTaskPlugDef,
  StudentHistoryScreenDef,
  StudentOutcomeScreenDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
// gen:imports

/** Реестр кода модуля `mentoring`. */
export const mentoringCodes = (): CodeLoaders =>
  CodeLoaders.of(MentoringUiModuleDef, [
    CodeLoader.screen(
      MentorStreamsScreenDef,
      async () =>
        new (
          await import('./my-streams/mentor-streams.scode')
        ).MentorStreamsScreenCode(),
    ),
    CodeLoader.screen(
      StudentOutcomeScreenDef,
      async () =>
        new (
          await import('./set-student-outcome/student-outcome.scode')
        ).StudentOutcomeScreenCode(),
    ),
    CodeLoader.screen(
      StudentHistoryScreenDef,
      async () =>
        new (
          await import('./view-student-history/student-history.scode')
        ).StudentHistoryScreenCode(),
    ),
    CodeLoader.plug(
      OutcomeDueTaskPlugDef,
      async () =>
        new (
          await import('./set-student-outcome/outcome-due-task.pcode')
        ).OutcomeDueTaskPlugCode(),
    ),
    // gen:codes
  ]);
