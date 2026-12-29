import {
  AlumniGroupExcludedNotificationDef,
  AlumniReviewDueNotificationDef,
  AlumniReviewScreenDef,
  CompletableTaskPlugDef,
  EnrollmentApprovedNotificationDef,
  EnrollmentDeclinedNotificationDef,
  EnrollmentRequestScreenDef,
  EnrollmentRequestsScreenDef,
  EnrollmentRequestTaskPlugDef,
  GroupJoinApprovedNotificationDef,
  GroupJoinDeclinedNotificationDef,
  GroupJoinRequestLingeredNotificationDef,
  GroupJoinRequestReceivedNotificationDef,
  GroupJoinTaskPlugDef,
  GroupOutsiderExcludedNotificationDef,
  GroupOutsidersScreenDef,
  GroupOutsiderTaskPlugDef,
  KeepTermScreenDef,
  LapseRecordedNotificationDef,
  LapseReportedNotificationDef,
  LapseWarningNotificationDef,
  PauseReportedNotificationDef,
  RequestQuestionnaireScreenDef,
  ReturnDeclinedNotificationDef,
  ReturnRequestConfirmScreenDef,
  ReturnRequestScreenDef,
  ReturnRequestSentScreenDef,
  ReturnRequestTaskPlugDef,
  StartDueTaskPlugDef,
  StreamActionCancelledNotificationDef,
  StreamCardScreenDef,
  StreamCatalogScreenDef,
  StreamCompareScreenDef,
  StreamCompletedNotificationDef,
  StreamCreateScreenDef,
  StreamDaySummaryNotificationDef,
  StreamDetailsScreenDef,
  StreamEditScreenDef,
  StreamEnrolledScreenDef,
  StreamEnrollScreenDef,
  StreamIdleTermScreenDef,
  StreamLaunchedNotificationDef,
  StreamLeftScreenDef,
  StreamModulePickScreenDef,
  StreamNextChosenScreenDef,
  StreamNextScreenDef,
  StreamRecordsScreenDef,
  StreamsUiModuleDef,
  StreamTopicFinishedNotificationDef,
  StreamTopicWelcomeNotificationDef,
  StudentActionCancelledNotificationDef,
  StudentCardScreenDef,
  StudentEnrolledNotificationDef,
  StudentGroupLeftNotificationDef,
  StudentGroupSetupNotificationDef,
  StudentIdleTaskPlugDef,
  StudentKeptNotificationDef,
  StudentLapsedNotificationDef,
  StudentLeftNotificationDef,
  StudentReinstatedNotificationDef,
  StudentReportsScreenDef,
  StudyOutcomeChangedNotificationDef,
  StudyOutcomeNotificationDef,
  TopicGroupExcludedNotificationDef,
  TopicGroupExcludedOnChoiceNotificationDef,
  TopicRemovalSoonNotificationDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
import type { StreamsFacts } from './streams-facts.types';
// gen:imports

/**
 * Реестр кода модуля `streams`. Адрес сообщества школы (`facts.communityUrl`)
 * получают экраны со связью с человеком: заявки, карточка потока, запись;
 * зону школы (`facts.schoolTimeZone`) — приветствие в теме потока и задача
 * «пора запустить».
 */
export const streamsCodes = (facts: StreamsFacts): CodeLoaders =>
  CodeLoaders.of(StreamsUiModuleDef, [
    CodeLoader.screen(
      StreamCatalogScreenDef,
      async () =>
        new (
          await import('./browse-streams/stream-catalog.scode')
        ).StreamCatalogScreenCode(),
    ),
    CodeLoader.screen(
      StreamCardScreenDef,
      async () =>
        new (
          await import('./view-stream/stream-card.scode')
        ).StreamCardScreenCode(),
    ),
    CodeLoader.screen(
      StreamDetailsScreenDef,
      async () =>
        new (
          await import('./view-stream/stream-details.scode')
        ).StreamDetailsScreenCode(),
    ),
    CodeLoader.screen(
      StreamEnrollScreenDef,
      async () =>
        new (
          await import('./enroll-in-stream/stream-enroll.scode')
        ).StreamEnrollScreenCode(facts.communityUrl),
    ),
    CodeLoader.screen(
      StreamEnrolledScreenDef,
      async () =>
        new (
          await import('./enroll-in-stream/stream-enrolled.scode')
        ).StreamEnrolledScreenCode(),
    ),
    CodeLoader.screen(
      StreamLeftScreenDef,
      async () =>
        new (
          await import('./view-stream/stream-left.scode')
        ).StreamLeftScreenCode(),
    ),
    CodeLoader.notification(
      StudentLeftNotificationDef,
      async () =>
        new (
          await import('./manage-stream/student-left.ncode')
        ).StudentLeftNotificationCode(),
    ),
    CodeLoader.notification(
      StudentGroupSetupNotificationDef,
      async () =>
        new (
          await import('./student-group/student-group-setup.ncode')
        ).StudentGroupSetupNotificationCode(),
    ),
    CodeLoader.notification(
      StudentGroupLeftNotificationDef,
      async () =>
        new (
          await import('./manage-stream/student-group-left.ncode')
        ).StudentGroupLeftNotificationCode(),
    ),
    CodeLoader.screen(
      StreamModulePickScreenDef,
      async () =>
        new (
          await import('./new-stream/stream-module-pick.scode')
        ).StreamModulePickScreenCode(),
    ),
    CodeLoader.screen(
      StreamCreateScreenDef,
      async () =>
        new (
          await import('./new-stream/stream-create.scode')
        ).StreamCreateScreenCode(),
    ),
    CodeLoader.screen(
      StreamNextScreenDef,
      async () =>
        new (
          await import('./choose-next/stream-next.scode')
        ).StreamNextScreenCode(),
    ),
    CodeLoader.screen(
      GroupOutsidersScreenDef,
      async () =>
        new (
          await import('./review-outsiders/group-outsiders.scode')
        ).GroupOutsidersScreenCode(),
    ),
    CodeLoader.screen(
      AlumniReviewScreenDef,
      async () =>
        new (
          await import('./review-alumni/alumni-review.scode')
        ).AlumniReviewScreenCode(),
    ),
    CodeLoader.notification(
      AlumniReviewDueNotificationDef,
      async () =>
        new (
          await import('./review-alumni/alumni-review-due.ncode')
        ).AlumniReviewDueNotificationCode(),
    ),
    CodeLoader.notification(
      StreamTopicFinishedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/stream-topic-finished.ncode')
        ).StreamTopicFinishedNotificationCode(),
    ),
    CodeLoader.notification(
      StreamTopicWelcomeNotificationDef,
      async () =>
        new (
          await import('./manage-stream/stream-topic-welcome.ncode')
        ).StreamTopicWelcomeNotificationCode(facts.schoolTimeZone),
    ),
    CodeLoader.notification(
      StreamCompletedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/stream-completed.ncode')
        ).StreamCompletedNotificationCode(),
    ),
    CodeLoader.notification(
      TopicRemovalSoonNotificationDef,
      async () =>
        new (
          await import('./manage-stream/topic-removal-soon.ncode')
        ).TopicRemovalSoonNotificationCode(),
    ),
    CodeLoader.notification(
      StudyOutcomeNotificationDef,
      async () =>
        new (
          await import('./choose-next/study-outcome.ncode')
        ).StudyOutcomeNotificationCode(),
    ),
    CodeLoader.screen(
      StreamEditScreenDef,
      async () =>
        new (
          await import('./view-stream/stream-edit.scode')
        ).StreamEditScreenCode(),
    ),
    CodeLoader.screen(
      StreamNextChosenScreenDef,
      async () =>
        new (
          await import('./choose-next/stream-next-chosen.scode')
        ).StreamNextChosenScreenCode(),
    ),
    CodeLoader.screen(
      StudentCardScreenDef,
      async () =>
        new (
          await import('./view-stream-students/student-card.scode')
        ).StudentCardScreenCode(),
    ),
    CodeLoader.screen(
      StreamCompareScreenDef,
      async () =>
        new (
          await import('./view-stream-students/stream-compare.scode')
        ).StreamCompareScreenCode(),
    ),
    CodeLoader.notification(
      StudyOutcomeChangedNotificationDef,
      async () =>
        new (
          await import('./choose-next/study-outcome-changed.ncode')
        ).StudyOutcomeChangedNotificationCode(),
    ),
    CodeLoader.screen(
      EnrollmentRequestScreenDef,
      async () =>
        new (
          await import('./decide-enrollment-request/enrollment-request.scode')
        ).EnrollmentRequestScreenCode(),
    ),
    CodeLoader.notification(
      StudentEnrolledNotificationDef,
      async () =>
        new (
          await import('./decide-enrollment-request/student-enrolled.ncode')
        ).StudentEnrolledNotificationCode(),
    ),
    CodeLoader.notification(
      StudentReinstatedNotificationDef,
      async () =>
        new (
          await import('./reinstate-student/student-reinstated.ncode')
        ).StudentReinstatedNotificationCode(),
    ),
    CodeLoader.notification(
      EnrollmentApprovedNotificationDef,
      async () =>
        new (
          await import('./decide-enrollment-request/enrollment-approved.ncode')
        ).EnrollmentApprovedNotificationCode(),
    ),
    CodeLoader.notification(
      EnrollmentDeclinedNotificationDef,
      async () =>
        new (
          await import('./decide-enrollment-request/enrollment-declined.ncode')
        ).EnrollmentDeclinedNotificationCode(),
    ),
    CodeLoader.notification(
      StudentActionCancelledNotificationDef,
      async () =>
        new (
          await import('./shared/student-action-cancelled.ncode')
        ).StudentActionCancelledNotificationCode(),
    ),
    CodeLoader.notification(
      StreamActionCancelledNotificationDef,
      async () =>
        new (
          await import('./shared/stream-action-cancelled.ncode')
        ).StreamActionCancelledNotificationCode(),
    ),
    CodeLoader.screen(
      EnrollmentRequestsScreenDef,
      async () =>
        new (
          await import('./decide-enrollment-request/enrollment-requests.scode')
        ).EnrollmentRequestsScreenCode(),
    ),
    CodeLoader.notification(
      GroupJoinRequestReceivedNotificationDef,
      async () =>
        new (
          await import('./decide-group-join/group-join-request-received.ncode')
        ).GroupJoinRequestReceivedNotificationCode(),
    ),
    CodeLoader.notification(
      GroupJoinRequestLingeredNotificationDef,
      async () =>
        new (
          await import('./decide-group-join/group-join-request-lingered.ncode')
        ).GroupJoinRequestLingeredNotificationCode(),
    ),
    CodeLoader.notification(
      GroupJoinDeclinedNotificationDef,
      async () =>
        new (
          await import('./decide-group-join/group-join-declined.ncode')
        ).GroupJoinDeclinedNotificationCode(),
    ),
    CodeLoader.notification(
      GroupJoinApprovedNotificationDef,
      async () =>
        new (
          await import('./decide-group-join/group-join-approved.ncode')
        ).GroupJoinApprovedNotificationCode(),
    ),
    CodeLoader.notification(
      GroupOutsiderExcludedNotificationDef,
      async () =>
        new (
          await import('./review-outsiders/group-outsider-excluded.ncode')
        ).GroupOutsiderExcludedNotificationCode(),
    ),
    CodeLoader.notification(
      AlumniGroupExcludedNotificationDef,
      async () =>
        new (
          await import('./review-alumni/alumni-group-excluded.ncode')
        ).AlumniGroupExcludedNotificationCode(),
    ),
    CodeLoader.notification(
      TopicGroupExcludedNotificationDef,
      async () =>
        new (
          await import('./choose-next/topic-group-excluded.ncode')
        ).TopicGroupExcludedNotificationCode(),
    ),
    CodeLoader.notification(
      TopicGroupExcludedOnChoiceNotificationDef,
      async () =>
        new (
          await import('./choose-next/topic-group-excluded-on-choice.ncode')
        ).TopicGroupExcludedOnChoiceNotificationCode(),
    ),
    CodeLoader.plug(
      GroupJoinTaskPlugDef,
      async () =>
        new (
          await import('./decide-group-join/group-join-task.pcode')
        ).GroupJoinTaskPlugCode(),
    ),
    CodeLoader.plug(
      GroupOutsiderTaskPlugDef,
      async () =>
        new (
          await import('./review-outsiders/group-outsider-task.pcode')
        ).GroupOutsiderTaskPlugCode(),
    ),
    CodeLoader.plug(
      EnrollmentRequestTaskPlugDef,
      async () =>
        new (
          await import(
            './decide-enrollment-request/enrollment-request-task.pcode'
          )
        ).EnrollmentRequestTaskPlugCode(),
    ),
    CodeLoader.screen(
      RequestQuestionnaireScreenDef,
      async () =>
        new (
          await import(
            './view-request-questionnaire/request-questionnaire.scode'
          )
        ).RequestQuestionnaireScreenCode(),
    ),
    CodeLoader.plug(
      StudentIdleTaskPlugDef,
      async () =>
        new (
          await import('./keep-student/student-idle-task.pcode')
        ).StudentIdleTaskPlugCode(),
    ),
    CodeLoader.screen(
      KeepTermScreenDef,
      async () =>
        new (
          await import('./keep-student/keep-term.scode')
        ).KeepTermScreenCode(),
    ),
    CodeLoader.notification(
      StudentKeptNotificationDef,
      async () =>
        new (
          await import('./keep-student/student-kept.ncode')
        ).StudentKeptNotificationCode(),
    ),
    CodeLoader.screen(
      StreamRecordsScreenDef,
      async () =>
        new (
          await import('./view-stream/stream-records.scode')
        ).StreamRecordsScreenCode(),
    ),
    CodeLoader.screen(
      StudentReportsScreenDef,
      async () =>
        new (
          await import('./view-stream/student-reports.scode')
        ).StudentReportsScreenCode(),
    ),
    CodeLoader.screen(
      StreamIdleTermScreenDef,
      async () =>
        new (
          await import('./view-stream/stream-idle-term.scode')
        ).StreamIdleTermScreenCode(),
    ),
    CodeLoader.notification(
      LapseWarningNotificationDef,
      async () =>
        new (
          await import('./manage-stream/lapse-warning.ncode')
        ).LapseWarningNotificationCode(),
    ),
    CodeLoader.notification(
      LapseReportedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/lapse-reported.ncode')
        ).LapseReportedNotificationCode(),
    ),
    CodeLoader.notification(
      LapseRecordedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/lapse-recorded.ncode')
        ).LapseRecordedNotificationCode(),
    ),
    CodeLoader.notification(
      StudentLapsedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/student-lapsed.ncode')
        ).StudentLapsedNotificationCode(),
    ),
    CodeLoader.notification(
      StreamDaySummaryNotificationDef,
      async () =>
        new (
          await import('./shared/stream-day-summary.ncode')
        ).StreamDaySummaryNotificationCode(),
    ),
    CodeLoader.notification(
      PauseReportedNotificationDef,
      async () =>
        new (
          await import('./shared/pause-reported.ncode')
        ).PauseReportedNotificationCode(),
    ),
    CodeLoader.notification(
      StreamLaunchedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/stream-launched.ncode')
        ).StreamLaunchedNotificationCode(),
    ),
    CodeLoader.plug(
      StartDueTaskPlugDef,
      async () =>
        new (
          await import('./view-stream/start-due-task.pcode')
        ).StartDueTaskPlugCode(facts.schoolTimeZone),
    ),
    CodeLoader.plug(
      CompletableTaskPlugDef,
      async () =>
        new (
          await import('./view-stream/completable-task.pcode')
        ).CompletableTaskPlugCode(),
    ),
    CodeLoader.screen(
      ReturnRequestConfirmScreenDef,
      async () =>
        new (
          await import('./request-return/return-request-confirm.scode')
        ).ReturnRequestConfirmScreenCode(),
    ),
    CodeLoader.screen(
      ReturnRequestSentScreenDef,
      async () =>
        new (
          await import('./request-return/return-request-sent.scode')
        ).ReturnRequestSentScreenCode(),
    ),
    CodeLoader.screen(
      ReturnRequestScreenDef,
      async () =>
        new (
          await import('./decide-return-request/return-request.scode')
        ).ReturnRequestScreenCode(facts.now),
    ),
    CodeLoader.notification(
      ReturnDeclinedNotificationDef,
      async () =>
        new (
          await import('./decide-return-request/return-declined.ncode')
        ).ReturnDeclinedNotificationCode(),
    ),
    CodeLoader.plug(
      ReturnRequestTaskPlugDef,
      async () =>
        new (
          await import('./decide-return-request/return-request-task.pcode')
        ).ReturnRequestTaskPlugCode(),
    ),
    // gen:codes
  ]);
