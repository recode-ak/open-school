import { UiModuleDef } from 'dmg-ui';
import { BrowseStreamsStoryDef } from './browse-streams/browse-streams.story';
import { StreamCatalogScreenDef } from './browse-streams/stream-catalog.screen';
import { ChooseNextStoryDef } from './choose-next/choose-next.story';
import { StreamNextScreenDef } from './choose-next/stream-next.screen';
import { StreamNextChosenScreenDef } from './choose-next/stream-next-chosen.screen';
import { StudyOutcomeNotificationDef } from './choose-next/study-outcome.notification';
import { StudyOutcomeChangedNotificationDef } from './choose-next/study-outcome-changed.notification';
import { DecideEnrollmentRequestStoryDef } from './decide-enrollment-request/decide-enrollment-request.story';
import { EnrollmentApprovedNotificationDef } from './decide-enrollment-request/enrollment-approved.notification';
import { EnrollmentDeclinedNotificationDef } from './decide-enrollment-request/enrollment-declined.notification';
import { EnrollmentRequestScreenDef } from './decide-enrollment-request/enrollment-request.screen';
import { EnrollmentRequestedNotificationDef } from './decide-enrollment-request/enrollment-requested.notification';
import { EnrollmentRequestsScreenDef } from './decide-enrollment-request/enrollment-requests.screen';
import { StudentEnrolledNotificationDef } from './decide-enrollment-request/student-enrolled.notification';
import { DecideGroupJoinStoryDef } from './decide-group-join/decide-group-join.story';
import { GroupJoinApprovedNotificationDef } from './decide-group-join/group-join-approved.notification';
import { GroupJoinDeclinedNotificationDef } from './decide-group-join/group-join-declined.notification';
import { GroupJoinRequestLingeredNotificationDef } from './decide-group-join/group-join-request-lingered.notification';
import { GroupJoinRequestReceivedNotificationDef } from './decide-group-join/group-join-request-received.notification';
import { GroupJoinTaskPlugDef } from './decide-group-join/group-join-task.plug';
import { GroupRequestScreenDef } from './decide-group-join/group-request.screen';
import { EnrollInStreamStoryDef } from './enroll-in-stream/enroll-in-stream.story';
import { StreamEnrollScreenDef } from './enroll-in-stream/stream-enroll.screen';
import { StreamEnrolledScreenDef } from './enroll-in-stream/stream-enrolled.screen';
import { CandidateNoticeNotificationDef } from './manage-stream/candidate-notice.notification';
import { ManageStreamStoryDef } from './manage-stream/manage-stream.story';
import { ProgramFinishedNotificationDef } from './manage-stream/program-finished.notification';
import { RemoveCandidateScreenDef } from './manage-stream/remove-candidate.screen';
import { StreamCompletedNotificationDef } from './manage-stream/stream-completed.notification';
import { StreamTopicFinishedNotificationDef } from './manage-stream/stream-topic-finished.notification';
import { StreamTopicWelcomeNotificationDef } from './manage-stream/stream-topic-welcome.notification';
import { StudentGroupLeftNotificationDef } from './manage-stream/student-group-left.notification';
import { StudentLeftNotificationDef } from './manage-stream/student-left.notification';
import { StudentRemovedNotificationDef } from './manage-stream/student-removed.notification';
import { StudyStalledNotificationDef } from './manage-stream/study-stalled.notification';
import { TopicRemovalSoonNotificationDef } from './manage-stream/topic-removal-soon.notification';
import { NewStreamStoryDef } from './new-stream/new-stream.story';
import { StreamCreateScreenDef } from './new-stream/stream-create.screen';
import { StreamModulePickScreenDef } from './new-stream/stream-module-pick.screen';
import { StudentReinstatedNotificationDef } from './reinstate-student/student-reinstated.notification';
import { AlumniReviewScreenDef } from './review-alumni/alumni-review.screen';
import { AlumniReviewDueNotificationDef } from './review-alumni/alumni-review-due.notification';
import { ReviewAlumniStoryDef } from './review-alumni/review-alumni.story';
import { GroupOutsiderExcludedNotificationDef } from './review-outsiders/group-outsider-excluded.notification';
import { GroupOutsiderTaskPlugDef } from './review-outsiders/group-outsider-task.plug';
import { GroupOutsidersScreenDef } from './review-outsiders/group-outsiders.screen';
import { ReviewOutsidersStoryDef } from './review-outsiders/review-outsiders.story';
import { GroupJoinRequestNotificationDef } from './student-group/group-join-request.notification';
import { GroupJoinRequestLingeringReminderNotificationDef } from './student-group/group-join-request-lingering-reminder.notification';
import { StudentGroupOutsiderNotificationDef } from './student-group/student-group-outsider.notification';
import { StudentGroupSetupNotificationDef } from './student-group/student-group-setup.notification';
import { StreamCardScreenDef } from './view-stream/stream-card.screen';
import { StreamDetailsScreenDef } from './view-stream/stream-details.screen';
import { StreamEditScreenDef } from './view-stream/stream-edit.screen';
import { StreamLeftScreenDef } from './view-stream/stream-left.screen';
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
    RemoveCandidateScreenDef,
    StreamModulePickScreenDef,
    StreamCreateScreenDef,
    StreamNextScreenDef,
    GroupRequestScreenDef,
    GroupOutsidersScreenDef,
    AlumniReviewScreenDef,
    StreamEditScreenDef,
    StreamNextChosenScreenDef,
    StudentCardScreenDef,
    StreamCompareScreenDef,
    EnrollmentRequestScreenDef,
    EnrollmentRequestsScreenDef,
    // gen:screens
  ],
  stories: [
    BrowseStreamsStoryDef,
    ViewStreamStoryDef,
    EnrollInStreamStoryDef,
    ManageStreamStoryDef,
    NewStreamStoryDef,
    ChooseNextStoryDef,
    DecideGroupJoinStoryDef,
    ReviewOutsidersStoryDef,
    ReviewAlumniStoryDef,
    ViewStreamStudentsStoryDef,
    DecideEnrollmentRequestStoryDef,
    // gen:stories
  ],
  notifications: [
    StudyStalledNotificationDef,
    CandidateNoticeNotificationDef,
    StudentRemovedNotificationDef,
    StudentLeftNotificationDef,
    StudentGroupOutsiderNotificationDef,
    StudentGroupSetupNotificationDef,
    StudentGroupLeftNotificationDef,
    GroupJoinRequestNotificationDef,
    GroupJoinRequestReceivedNotificationDef,
    GroupJoinRequestLingeredNotificationDef,
    GroupJoinRequestLingeringReminderNotificationDef,
    GroupJoinDeclinedNotificationDef,
    GroupJoinApprovedNotificationDef,
    GroupOutsiderExcludedNotificationDef,
    StreamTopicFinishedNotificationDef,
    StreamTopicWelcomeNotificationDef,
    StreamCompletedNotificationDef,
    TopicRemovalSoonNotificationDef,
    ProgramFinishedNotificationDef,
    StudyOutcomeNotificationDef,
    AlumniReviewDueNotificationDef,
    StudyOutcomeChangedNotificationDef,
    StudentEnrolledNotificationDef,
    EnrollmentRequestedNotificationDef,
    EnrollmentApprovedNotificationDef,
    EnrollmentDeclinedNotificationDef,
    StudentReinstatedNotificationDef,
    // gen:notifications
  ],
  plugs: [
    GroupJoinTaskPlugDef,
    GroupOutsiderTaskPlugDef,
    // gen:plugs
  ],
});
