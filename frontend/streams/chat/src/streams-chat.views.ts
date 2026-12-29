import { StreamsUiModuleDef } from '@o-scl/ui';
import { ChatViews } from 'dmg-ui/chat-ui';
import { StreamCatalogView } from './browse-streams/stream-catalog.view';
import { StreamNextView } from './choose-next/stream-next.view';
import { StreamNextChosenView } from './choose-next/stream-next-chosen.view';
import { StudyOutcomeView } from './choose-next/study-outcome.view';
import { StudyOutcomeChangedView } from './choose-next/study-outcome-changed.view';
import { TopicGroupExcludedView } from './choose-next/topic-group-excluded.view';
import { TopicGroupExcludedOnChoiceView } from './choose-next/topic-group-excluded-on-choice.view';
import { EnrollmentApprovedView } from './decide-enrollment-request/enrollment-approved.view';
import { EnrollmentDeclinedView } from './decide-enrollment-request/enrollment-declined.view';
import { EnrollmentRequestView } from './decide-enrollment-request/enrollment-request.view';
import { EnrollmentRequestsView } from './decide-enrollment-request/enrollment-requests.view';
import { StudentEnrolledView } from './decide-enrollment-request/student-enrolled.view';
import { GroupJoinApprovedView } from './decide-group-join/group-join-approved.view';
import { GroupJoinDeclinedView } from './decide-group-join/group-join-declined.view';
import { GroupJoinRequestLingeredView } from './decide-group-join/group-join-request-lingered.view';
import { GroupJoinRequestReceivedView } from './decide-group-join/group-join-request-received.view';
import { ReturnDeclinedView } from './decide-return-request/return-declined.view';
import { ReturnRequestView } from './decide-return-request/return-request.view';
import { StreamEnrollView } from './enroll-in-stream/stream-enroll.view';
import { StreamEnrolledView } from './enroll-in-stream/stream-enrolled.view';
import { KeepTermView } from './keep-student/keep-term.view';
import { StudentKeptView } from './keep-student/student-kept.view';
import { LapseRecordedView } from './manage-stream/lapse-recorded.view';
import { LapseReportedView } from './manage-stream/lapse-reported.view';
import { LapseWarningView } from './manage-stream/lapse-warning.view';
import { StreamCompletedView } from './manage-stream/stream-completed.view';
import { StreamLaunchedView } from './manage-stream/stream-launched.view';
import { StreamTopicFinishedView } from './manage-stream/stream-topic-finished.view';
import { StreamTopicWelcomeView } from './manage-stream/stream-topic-welcome.view';
import { StudentGroupLeftView } from './manage-stream/student-group-left.view';
import { StudentLapsedView } from './manage-stream/student-lapsed.view';
import { StudentLeftView } from './manage-stream/student-left.view';
import { TopicRemovalSoonView } from './manage-stream/topic-removal-soon.view';
import { StreamCreateView } from './new-stream/stream-create.view';
import { StreamModulePickView } from './new-stream/stream-module-pick.view';
import { StudentReinstatedView } from './reinstate-student/student-reinstated.view';
import { ReturnRequestConfirmView } from './request-return/return-request-confirm.view';
import { ReturnRequestSentView } from './request-return/return-request-sent.view';
import { AlumniGroupExcludedView } from './review-alumni/alumni-group-excluded.view';
import { AlumniReviewView } from './review-alumni/alumni-review.view';
import { AlumniReviewDueView } from './review-alumni/alumni-review-due.view';
import { GroupOutsiderExcludedView } from './review-outsiders/group-outsider-excluded.view';
import { GroupOutsidersView } from './review-outsiders/group-outsiders.view';
import { PauseReportedView } from './shared/pause-reported.view';
import { StreamActionCancelledView } from './shared/stream-action-cancelled.view';
import { StreamDaySummaryView } from './shared/stream-day-summary.view';
import { StudentActionCancelledView } from './shared/student-action-cancelled.view';
import { StudentGroupSetupView } from './student-group/student-group-setup.view';
import { RequestQuestionnaireView } from './view-request-questionnaire/request-questionnaire.view';
import { StreamCardView } from './view-stream/stream-card.view';
import { StreamDetailsView } from './view-stream/stream-details.view';
import { StreamEditView } from './view-stream/stream-edit.view';
import { StreamIdleTermView } from './view-stream/stream-idle-term.view';
import { StreamLeftView } from './view-stream/stream-left.view';
import { StreamRecordsView } from './view-stream/stream-records.view';
import { StudentReportsView } from './view-stream/student-reports.view';
import { StreamCompareView } from './view-stream-students/stream-compare.view';
import { StudentCardView } from './view-stream-students/student-card.view';
// gen:imports

/** Представления модуля `streams` в канале `chat`. */
export const streamsChatViews = ChatViews.of(StreamsUiModuleDef, [
  StreamCatalogView,
  StreamCardView,
  StreamDetailsView,
  StreamEnrollView,
  StreamEnrolledView,
  StreamLeftView,
  StudentLeftView,
  StudentGroupSetupView,
  StudentGroupLeftView,
  StreamModulePickView,
  StreamCreateView,
  StreamNextView,
  GroupOutsidersView,
  StreamTopicFinishedView,
  StreamTopicWelcomeView,
  StreamCompletedView,
  StreamLaunchedView,
  TopicRemovalSoonView,
  StudyOutcomeView,
  AlumniReviewView,
  AlumniReviewDueView,
  StreamEditView,
  StreamNextChosenView,
  StudentCardView,
  StreamCompareView,
  StudyOutcomeChangedView,
  EnrollmentRequestView,
  StudentEnrolledView,
  EnrollmentApprovedView,
  EnrollmentDeclinedView,
  StudentActionCancelledView,
  StreamActionCancelledView,
  StudentReinstatedView,
  EnrollmentRequestsView,
  GroupJoinRequestReceivedView,
  GroupJoinRequestLingeredView,
  GroupJoinDeclinedView,
  GroupJoinApprovedView,
  GroupOutsiderExcludedView,
  RequestQuestionnaireView,
  KeepTermView,
  StudentKeptView,
  StreamIdleTermView,
  StreamRecordsView,
  StudentReportsView,
  LapseWarningView,
  LapseReportedView,
  LapseRecordedView,
  StudentLapsedView,
  PauseReportedView,
  StreamDaySummaryView,
  ReturnRequestConfirmView,
  ReturnRequestSentView,
  ReturnRequestView,
  ReturnDeclinedView,
  AlumniGroupExcludedView,
  TopicGroupExcludedView,
  TopicGroupExcludedOnChoiceView,
  // gen:views
]);
