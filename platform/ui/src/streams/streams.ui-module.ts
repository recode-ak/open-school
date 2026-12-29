import { UiModuleDef } from 'dmg-ui';
import { BrowseStreamsStoryDef } from './browse-streams/browse-streams.story';
import { StreamCatalogScreenDef } from './browse-streams/stream-catalog.screen';
import { ChooseNextStoryDef } from './choose-next/choose-next.story';
import { StreamNextScreenDef } from './choose-next/stream-next.screen';
import { StreamNextChosenScreenDef } from './choose-next/stream-next-chosen.screen';
import { StudyOutcomeNotificationDef } from './choose-next/study-outcome.notification';
import { StudyOutcomeChangedNotificationDef } from './choose-next/study-outcome-changed.notification';
import { TopicGroupExcludedNotificationDef } from './choose-next/topic-group-excluded.notification';
import { TopicGroupExcludedOnChoiceNotificationDef } from './choose-next/topic-group-excluded-on-choice.notification';
import { DecideEnrollmentRequestStoryDef } from './decide-enrollment-request/decide-enrollment-request.story';
import { EnrollmentApprovedNotificationDef } from './decide-enrollment-request/enrollment-approved.notification';
import { EnrollmentDeclinedNotificationDef } from './decide-enrollment-request/enrollment-declined.notification';
import { EnrollmentRequestScreenDef } from './decide-enrollment-request/enrollment-request.screen';
import { EnrollmentRequestTaskPlugDef } from './decide-enrollment-request/enrollment-request-task.plug';
import { EnrollmentRequestsScreenDef } from './decide-enrollment-request/enrollment-requests.screen';
import { StudentEnrolledNotificationDef } from './decide-enrollment-request/student-enrolled.notification';
import { GroupJoinApprovedNotificationDef } from './decide-group-join/group-join-approved.notification';
import { GroupJoinDeclinedNotificationDef } from './decide-group-join/group-join-declined.notification';
import { GroupJoinRequestLingeredNotificationDef } from './decide-group-join/group-join-request-lingered.notification';
import { GroupJoinRequestReceivedNotificationDef } from './decide-group-join/group-join-request-received.notification';
import { GroupJoinTaskPlugDef } from './decide-group-join/group-join-task.plug';
import { DecideReturnRequestStoryDef } from './decide-return-request/decide-return-request.story';
import { ReturnDeclinedNotificationDef } from './decide-return-request/return-declined.notification';
import { ReturnRequestScreenDef } from './decide-return-request/return-request.screen';
import { ReturnRequestTaskPlugDef } from './decide-return-request/return-request-task.plug';
import { EnrollInStreamStoryDef } from './enroll-in-stream/enroll-in-stream.story';
import { StreamEnrollScreenDef } from './enroll-in-stream/stream-enroll.screen';
import { StreamEnrolledScreenDef } from './enroll-in-stream/stream-enrolled.screen';
import { KeepStudentStoryDef } from './keep-student/keep-student.story';
import { KeepTermScreenDef } from './keep-student/keep-term.screen';
import { StudentIdleTaskPlugDef } from './keep-student/student-idle-task.plug';
import { StudentKeptNotificationDef } from './keep-student/student-kept.notification';
import { LapseRecordedNotificationDef } from './manage-stream/lapse-recorded.notification';
import { LapseReportedNotificationDef } from './manage-stream/lapse-reported.notification';
import { LapseWarningNotificationDef } from './manage-stream/lapse-warning.notification';
import { StreamCompletedNotificationDef } from './manage-stream/stream-completed.notification';
import { StreamLaunchedNotificationDef } from './manage-stream/stream-launched.notification';
import { StreamTopicFinishedNotificationDef } from './manage-stream/stream-topic-finished.notification';
import { StreamTopicWelcomeNotificationDef } from './manage-stream/stream-topic-welcome.notification';
import { StudentGroupLeftNotificationDef } from './manage-stream/student-group-left.notification';
import { StudentLapsedNotificationDef } from './manage-stream/student-lapsed.notification';
import { StudentLeftNotificationDef } from './manage-stream/student-left.notification';
import { TopicRemovalSoonNotificationDef } from './manage-stream/topic-removal-soon.notification';
import { NewStreamStoryDef } from './new-stream/new-stream.story';
import { StreamCreateScreenDef } from './new-stream/stream-create.screen';
import { StreamModulePickScreenDef } from './new-stream/stream-module-pick.screen';
import { StudentReinstatedNotificationDef } from './reinstate-student/student-reinstated.notification';
import { RequestReturnStoryDef } from './request-return/request-return.story';
import { ReturnRequestConfirmScreenDef } from './request-return/return-request-confirm.screen';
import { ReturnRequestSentScreenDef } from './request-return/return-request-sent.screen';
import { AlumniGroupExcludedNotificationDef } from './review-alumni/alumni-group-excluded.notification';
import { AlumniReviewScreenDef } from './review-alumni/alumni-review.screen';
import { AlumniReviewDueNotificationDef } from './review-alumni/alumni-review-due.notification';
import { ReviewAlumniStoryDef } from './review-alumni/review-alumni.story';
import { GroupOutsiderExcludedNotificationDef } from './review-outsiders/group-outsider-excluded.notification';
import { GroupOutsiderTaskPlugDef } from './review-outsiders/group-outsider-task.plug';
import { GroupOutsidersScreenDef } from './review-outsiders/group-outsiders.screen';
import { ReviewOutsidersStoryDef } from './review-outsiders/review-outsiders.story';
import { PauseReportedNotificationDef } from './shared/pause-reported.notification';
import { StreamActionCancelledNotificationDef } from './shared/stream-action-cancelled.notification';
import { StreamDaySummaryNotificationDef } from './shared/stream-day-summary.notification';
import { StudentActionCancelledNotificationDef } from './shared/student-action-cancelled.notification';
import { StudentGroupSetupNotificationDef } from './student-group/student-group-setup.notification';
import { RequestQuestionnaireScreenDef } from './view-request-questionnaire/request-questionnaire.screen';
import { ViewRequestQuestionnaireStoryDef } from './view-request-questionnaire/view-request-questionnaire.story';
import { CompletableTaskPlugDef } from './view-stream/completable-task.plug';
import { StartDueTaskPlugDef } from './view-stream/start-due-task.plug';
import { StreamCardScreenDef } from './view-stream/stream-card.screen';
import { StreamDetailsScreenDef } from './view-stream/stream-details.screen';
import { StreamEditScreenDef } from './view-stream/stream-edit.screen';
import { StreamIdleTermScreenDef } from './view-stream/stream-idle-term.screen';
import { StreamLeftScreenDef } from './view-stream/stream-left.screen';
import { StreamRecordsScreenDef } from './view-stream/stream-records.screen';
import { StudentReportsScreenDef } from './view-stream/student-reports.screen';
import { ViewStreamStoryDef } from './view-stream/view-stream.story';
import { StreamCompareScreenDef } from './view-stream-students/stream-compare.screen';
import { StudentCardScreenDef } from './view-stream-students/student-card.screen';
import { ViewStreamStudentsStoryDef } from './view-stream-students/view-stream-students.story';
// gen:imports

/** UI-модуль `streams`: каталог потоков школы, карточка потока и его детали. */
export const StreamsUiModuleDef = UiModuleDef.define({
  name: 'streams',
  label: 'Потоки',
  description:
    'Потоки школы по статусам, карточка потока с записью и менторскими действиями, детали потока, заявки в идущий поток.',
  screens: [
    StreamCatalogScreenDef,
    StreamCardScreenDef,
    StreamDetailsScreenDef,
    StreamEnrollScreenDef,
    StreamEnrolledScreenDef,
    StreamLeftScreenDef,
    StreamModulePickScreenDef,
    StreamCreateScreenDef,
    StreamNextScreenDef,
    GroupOutsidersScreenDef,
    AlumniReviewScreenDef,
    StreamEditScreenDef,
    StreamNextChosenScreenDef,
    StudentCardScreenDef,
    StreamCompareScreenDef,
    EnrollmentRequestScreenDef,
    EnrollmentRequestsScreenDef,
    RequestQuestionnaireScreenDef,
    KeepTermScreenDef,
    StreamIdleTermScreenDef,
    StreamRecordsScreenDef,
    StudentReportsScreenDef,
    ReturnRequestConfirmScreenDef,
    ReturnRequestSentScreenDef,
    ReturnRequestScreenDef,
    // gen:screens
  ],
  stories: [
    BrowseStreamsStoryDef,
    ViewStreamStoryDef,
    EnrollInStreamStoryDef,
    NewStreamStoryDef,
    ChooseNextStoryDef,
    ReviewOutsidersStoryDef,
    ReviewAlumniStoryDef,
    ViewStreamStudentsStoryDef,
    DecideEnrollmentRequestStoryDef,
    ViewRequestQuestionnaireStoryDef,
    KeepStudentStoryDef,
    RequestReturnStoryDef,
    DecideReturnRequestStoryDef,
    // gen:stories
  ],
  notifications: [
    StudentLeftNotificationDef,
    StudentGroupSetupNotificationDef,
    StudentGroupLeftNotificationDef,
    GroupJoinRequestReceivedNotificationDef,
    GroupJoinRequestLingeredNotificationDef,
    GroupJoinDeclinedNotificationDef,
    GroupJoinApprovedNotificationDef,
    GroupOutsiderExcludedNotificationDef,
    AlumniGroupExcludedNotificationDef,
    StreamTopicFinishedNotificationDef,
    StreamTopicWelcomeNotificationDef,
    StreamCompletedNotificationDef,
    StreamLaunchedNotificationDef,
    TopicRemovalSoonNotificationDef,
    StudyOutcomeNotificationDef,
    AlumniReviewDueNotificationDef,
    StudyOutcomeChangedNotificationDef,
    TopicGroupExcludedNotificationDef,
    TopicGroupExcludedOnChoiceNotificationDef,
    StudentEnrolledNotificationDef,
    EnrollmentApprovedNotificationDef,
    EnrollmentDeclinedNotificationDef,
    StudentActionCancelledNotificationDef,
    StreamActionCancelledNotificationDef,
    StudentReinstatedNotificationDef,
    StudentKeptNotificationDef,
    LapseWarningNotificationDef,
    LapseReportedNotificationDef,
    LapseRecordedNotificationDef,
    StudentLapsedNotificationDef,
    PauseReportedNotificationDef,
    ReturnDeclinedNotificationDef,
    StreamDaySummaryNotificationDef,
    // gen:notifications
  ],
  plugs: [
    GroupJoinTaskPlugDef,
    GroupOutsiderTaskPlugDef,
    EnrollmentRequestTaskPlugDef,
    StudentIdleTaskPlugDef,
    StartDueTaskPlugDef,
    CompletableTaskPlugDef,
    ReturnRequestTaskPlugDef,
    // gen:plugs
  ],
});
