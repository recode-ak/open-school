import {
  AlumniReviewDueNotificationDef,
  AlumniReviewScreenDef,
  CandidateNoticeNotificationDef,
  EnrollmentApprovedNotificationDef,
  EnrollmentDeclinedNotificationDef,
  EnrollmentRequestedNotificationDef,
  EnrollmentRequestScreenDef,
  EnrollmentRequestsScreenDef,
  GroupJoinApprovedNotificationDef,
  GroupJoinDeclinedNotificationDef,
  GroupJoinRequestLingeredNotificationDef,
  GroupJoinRequestLingeringReminderNotificationDef,
  GroupJoinRequestNotificationDef,
  GroupJoinRequestReceivedNotificationDef,
  GroupJoinTaskPlugDef,
  GroupOutsiderExcludedNotificationDef,
  GroupOutsidersScreenDef,
  GroupOutsiderTaskPlugDef,
  GroupRequestScreenDef,
  ProgramFinishedNotificationDef,
  RemoveCandidateScreenDef,
  StreamCardScreenDef,
  StreamCatalogScreenDef,
  StreamCompareScreenDef,
  StreamCompletedNotificationDef,
  StreamCreateScreenDef,
  StreamDetailsScreenDef,
  StreamEditScreenDef,
  StreamEnrolledScreenDef,
  StreamEnrollScreenDef,
  StreamLeftScreenDef,
  StreamModulePickScreenDef,
  StreamNextChosenScreenDef,
  StreamNextScreenDef,
  StreamsUiModuleDef,
  StreamTopicFinishedNotificationDef,
  StreamTopicWelcomeNotificationDef,
  StudentCardScreenDef,
  StudentEnrolledNotificationDef,
  StudentGroupLeftNotificationDef,
  StudentGroupOutsiderNotificationDef,
  StudentGroupSetupNotificationDef,
  StudentLeftNotificationDef,
  StudentReinstatedNotificationDef,
  StudentRemovedNotificationDef,
  StudyOutcomeChangedNotificationDef,
  StudyOutcomeNotificationDef,
  StudyStalledNotificationDef,
  TopicRemovalSoonNotificationDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
import type { StreamsFacts } from './streams-facts.types';
// gen:imports

/**
 * Реестр кода модуля `streams`. Адрес сообщества школы (`facts.communityUrl`)
 * получают экраны со связью с человеком: заявки, карточка потока, запись;
 * зону школы (`facts.schoolTimeZone`) — приветствие в теме потока.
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
    CodeLoader.screen(
      RemoveCandidateScreenDef,
      async () =>
        new (
          await import('./manage-stream/remove-candidate.scode')
        ).RemoveCandidateScreenCode(),
    ),
    CodeLoader.notification(
      StudyStalledNotificationDef,
      async () =>
        new (
          await import('./manage-stream/study-stalled.ncode')
        ).StudyStalledNotificationCode(),
    ),
    CodeLoader.notification(
      CandidateNoticeNotificationDef,
      async () =>
        new (
          await import('./manage-stream/candidate-notice.ncode')
        ).CandidateNoticeNotificationCode(),
    ),
    CodeLoader.notification(
      StudentRemovedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/student-removed.ncode')
        ).StudentRemovedNotificationCode(),
    ),
    CodeLoader.notification(
      StudentLeftNotificationDef,
      async () =>
        new (
          await import('./manage-stream/student-left.ncode')
        ).StudentLeftNotificationCode(),
    ),
    CodeLoader.notification(
      StudentGroupOutsiderNotificationDef,
      async () =>
        new (
          await import('./student-group/student-group-outsider.ncode')
        ).StudentGroupOutsiderNotificationCode(),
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
      GroupRequestScreenDef,
      async () =>
        new (
          await import('./decide-group-join/group-request.scode')
        ).GroupRequestScreenCode(),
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
      GroupJoinRequestNotificationDef,
      async () =>
        new (
          await import('./student-group/group-join-request.ncode')
        ).GroupJoinRequestNotificationCode(),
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
      ProgramFinishedNotificationDef,
      async () =>
        new (
          await import('./manage-stream/program-finished.ncode')
        ).ProgramFinishedNotificationCode(),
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
      EnrollmentRequestedNotificationDef,
      async () =>
        new (
          await import('./decide-enrollment-request/enrollment-requested.ncode')
        ).EnrollmentRequestedNotificationCode(),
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
      GroupJoinRequestLingeringReminderNotificationDef,
      async () =>
        new (
          await import(
            './student-group/group-join-request-lingering-reminder.ncode'
          )
        ).GroupJoinRequestLingeringReminderNotificationCode(),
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
    // gen:codes
  ]);
