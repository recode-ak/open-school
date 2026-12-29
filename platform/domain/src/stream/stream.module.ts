import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { PolisModuleDef } from '@o-scl/domain/polis/contract';
import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { ModuleDef } from 'dmg-core';
import { ReportsModuleDef } from '../reports/contract';
import { EnrollmentAttemptArDef } from './enrollment-attempt/enrollment-attempt.ar';
import { GetEnrollmentAttemptsUcDef } from './enrollment-attempt/uc/get-enrollment-attempts.uc';
import { CancelOutsiderTasksErDef } from './group-participant/er/cancel-outsider-tasks.er';
import { CloseJoinRequestTasksErDef } from './group-participant/er/close-join-request-tasks.er';
import { CloseOutsiderTasksErDef } from './group-participant/er/close-outsider-tasks.er';
import { OpenJoinRequestTasksErDef } from './group-participant/er/open-join-request-tasks.er';
import { OpenOutsiderTasksErDef } from './group-participant/er/open-outsider-tasks.er';
import { GroupParticipantArDef } from './group-participant/group-participant.ar';
import { NoticeLingeringRequestsJobDef } from './group-participant/job/notice-lingering-requests.job';
import { SyncOrganizerTasksJobDef } from './group-participant/job/sync-organizer-tasks.job';
import { AcceptGroupJoinUcDef } from './group-participant/uc/accept-group-join.uc';
import { AcceptOutsiderLeaveUcDef } from './group-participant/uc/accept-outsider-leave.uc';
import { ApproveJoinRequestUcDef } from './group-participant/uc/approve-join-request.uc';
import { DeclineJoinRequestUcDef } from './group-participant/uc/decline-join-request.uc';
import { ExcludeOutsiderUcDef } from './group-participant/uc/exclude-outsider.uc';
import { GetGroupInviteUcDef } from './group-participant/uc/get-group-invite.uc';
import { GetGroupJoinRequestUcDef } from './group-participant/uc/get-group-join-request.uc';
import { GetGroupOutsiderUcDef } from './group-participant/uc/get-group-outsider.uc';
import { GetGroupRequestLinkUcDef } from './group-participant/uc/get-group-request-link.uc';
import { GetGroupStandingUcDef } from './group-participant/uc/get-group-standing.uc';
import { KeepOutsiderUcDef } from './group-participant/uc/keep-outsider.uc';
import { ListGroupOutsidersUcDef } from './group-participant/uc/list-group-outsiders.uc';
import { ListJoinApprovalsUcDef } from './group-participant/uc/list-join-approvals.uc';
import { ListJoinDeclinesUcDef } from './group-participant/uc/list-join-declines.uc';
import { ListOutsiderExclusionsUcDef } from './group-participant/uc/list-outsider-exclusions.uc';
import { ListSchoolOrganizersUcDef } from './group-participant/uc/list-school-organizers.uc';
import { RequestGroupJoinUcDef } from './group-participant/uc/request-group-join.uc';
import { GroupReviewArDef } from './group-review/group-review.ar';
import { RequestGroupReviewJobDef } from './group-review/job/request-group-review.job';
import { GroupSetupArDef } from './group-setup/group-setup.ar';
import { CheckStudentGroupJobDef } from './group-setup/job/check-student-group.job';
import { CloseCompletableTaskErDef } from './stream/er/close-completable-task.er';
import { CloseStartDueTaskErDef } from './stream/er/close-start-due-task.er';
import { CreateStreamTopicErDef } from './stream/er/create-stream-topic.er';
import { MarkStreamTopicFinishedErDef } from './stream/er/mark-stream-topic-finished.er';
import { OpenCompletableTaskErDef } from './stream/er/open-completable-task.er';
import { SyncStartDueTaskErDef } from './stream/er/sync-start-due-task.er';
import { AnnounceTopicRemovalsJobDef } from './stream/job/announce-topic-removals.job';
import { NoticeStreamStartsJobDef } from './stream/job/notice-stream-starts.job';
import { RemoveStreamTopicsJobDef } from './stream/job/remove-stream-topics.job';
import { SyncStreamTasksJobDef } from './stream/job/sync-stream-tasks.job';
import { StreamArDef } from './stream/stream.ar';
import { ActivateStreamUcDef } from './stream/uc/activate-stream.uc';
import { ArchiveStreamUcDef } from './stream/uc/archive-stream.uc';
import { CompleteStreamUcDef } from './stream/uc/complete-stream.uc';
import { CreateStreamUcDef } from './stream/uc/create-stream.uc';
import { EditStreamUcDef } from './stream/uc/edit-stream.uc';
import { EraseStreamRecordUcDef } from './stream/uc/erase-stream-record.uc';
import { GetCourseOutcomesUcDef } from './stream/uc/get-course-outcomes.uc';
import { GetCourseUsageUcDef } from './stream/uc/get-course-usage.uc';
import { GetStreamUcDef } from './stream/uc/get-stream.uc';
import { GetStreamEnrollmentKeyUcDef } from './stream/uc/get-stream-enrollment-key.uc';
import { GetStreamLessonStepsUcDef } from './stream/uc/get-stream-lesson-steps.uc';
import { GetStreamMembersUcDef } from './stream/uc/get-stream-members.uc';
import { GetStreamPresenceUcDef } from './stream/uc/get-stream-presence.uc';
import { GetStreamProgressUcDef } from './stream/uc/get-stream-progress.uc';
import { GetStreamStepUcDef } from './stream/uc/get-stream-step.uc';
import { GetUserMentoringUcDef } from './stream/uc/get-user-mentoring.uc';
import { ListAbandonmentRecipientsUcDef } from './stream/uc/list-abandonment-recipients.uc';
import { ListCourseMentorsUcDef } from './stream/uc/list-course-mentors.uc';
import { ListStreamCardsUcDef } from './stream/uc/list-stream-cards.uc';
import { ListStreamGroupExclusionsUcDef } from './stream/uc/list-stream-group-exclusions.uc';
import { ListStreamGroupRecipientsUcDef } from './stream/uc/list-stream-group-recipients.uc';
import { ListStreamLearnersUcDef } from './stream/uc/list-stream-learners.uc';
import { ListStreamMentorsUcDef } from './stream/uc/list-stream-mentors.uc';
import { ListStreamRecordsUcDef } from './stream/uc/list-stream-records.uc';
import { ListStreamTopicPlacesUcDef } from './stream/uc/list-stream-topic-places.uc';
import { ListStreamsUcDef } from './stream/uc/list-streams.uc';
import { ListTopicWarningRecipientsUcDef } from './stream/uc/list-topic-warning-recipients.uc';
import { PreviewStreamContentSyncUcDef } from './stream/uc/preview-stream-content-sync.uc';
import { SyncStreamContentUcDef } from './stream/uc/sync-stream-content.uc';
import { StreamNumeratorArDef } from './stream-numerator/stream-numerator.ar';
import { GetNextStreamNumberUcDef } from './stream-numerator/uc/get-next-stream-number.uc';
import { CloseEnrollmentRequestTaskErDef } from './student/er/close-enrollment-request-task.er';
import { CloseIdleTasksErDef } from './student/er/close-idle-tasks.er';
import { CloseOutcomeDueTaskErDef } from './student/er/close-outcome-due-task.er';
import { CloseReturnRequestTaskErDef } from './student/er/close-return-request-task.er';
import { OpenEnrollmentRequestTaskErDef } from './student/er/open-enrollment-request-task.er';
import { OpenOutcomeDueTaskErDef } from './student/er/open-outcome-due-task.er';
import { OpenReturnRequestTaskErDef } from './student/er/open-return-request-task.er';
import { OpenStudentIdleTaskErDef } from './student/er/open-student-idle-task.er';
import { OpenStudyStalledTaskErDef } from './student/er/open-study-stalled-task.er';
import { FinishPolisStepsJobDef } from './student/job/finish-polis-steps.job';
import { InactivitySweepJobDef } from './student/job/inactivity-sweep.job';
import { SessionSweepJobDef } from './student/job/session-sweep.job';
import { SyncStudentTasksJobDef } from './student/job/sync-student-tasks.job';
import { SyncStudyLessonsJobDef } from './student/job/sync-study-lessons.job';
import { StudentArDef } from './student/student.ar';
import { AcceptGroupLeaveUcDef } from './student/uc/accept-group-leave.uc';
import { ApproveEnrollmentRequestUcDef } from './student/uc/approve-enrollment-request.uc';
import { CompleteStepUcDef } from './student/uc/complete-step.uc';
import { CompleteStudentUcDef } from './student/uc/complete-student.uc';
import { ContinueSessionUcDef } from './student/uc/continue-session.uc';
import { DeclineEnrollmentRequestUcDef } from './student/uc/decline-enrollment-request.uc';
import { DeclineReturnRequestUcDef } from './student/uc/decline-return-request.uc';
import { DismissAlumniUcDef } from './student/uc/dismiss-alumni.uc';
import { DropStudentUcDef } from './student/uc/drop-student.uc';
import { EndSessionUcDef } from './student/uc/end-session.uc';
import { EnrollStudentUcDef } from './student/uc/enroll-student.uc';
import { EraseStudentReportUcDef } from './student/uc/erase-student-report.uc';
import { GetStudentUcDef } from './student/uc/get-student.uc';
import { GetStudentHistoryUcDef } from './student/uc/get-student-history.uc';
import { GetStudentIdleUcDef } from './student/uc/get-student-idle.uc';
import { GetStudentInStreamUcDef } from './student/uc/get-student-in-stream.uc';
import { GetStudentProgressUcDef } from './student/uc/get-student-progress.uc';
import { GetStudentWaitUcDef } from './student/uc/get-student-wait.uc';
import { GetUserStudyUcDef } from './student/uc/get-user-study.uc';
import { KeepAlumniUcDef } from './student/uc/keep-alumni.uc';
import { KeepStudentUcDef } from './student/uc/keep-student.uc';
import { ListAlumniReviewUcDef } from './student/uc/list-alumni-review.uc';
import { ListCaseWaitersUcDef } from './student/uc/list-case-waiters.uc';
import { ListEnrollmentRequestsUcDef } from './student/uc/list-enrollment-requests.uc';
import { ListGroupExclusionsUcDef } from './student/uc/list-group-exclusions.uc';
import { ListOwnStudentsUcDef } from './student/uc/list-own-students.uc';
import { ListStudentReportsUcDef } from './student/uc/list-student-reports.uc';
import { ListStudyEndingsUcDef } from './student/uc/list-study-endings.uc';
import { ListTopicChoiceExclusionsUcDef } from './student/uc/list-topic-choice-exclusions.uc';
import { ReinstateStudentUcDef } from './student/uc/reinstate-student.uc';
import { RequestReturnUcDef } from './student/uc/request-return.uc';
import { ReturnSessionUcDef } from './student/uc/return-session.uc';
import { SetNextPreferenceUcDef } from './student/uc/set-next-preference.uc';
import { StartSessionUcDef } from './student/uc/start-session.uc';
import { TakePauseUcDef } from './student/uc/take-pause.uc';
import { SyncStudentReportsJobDef } from './student-report/job/sync-student-reports.job';
import { StudentReportArDef } from './student-report/student-report.ar';
import { SendDaySummariesJobDef } from './study-day/job/send-day-summaries.job';
import { SyncStreamReportsJobDef } from './study-day/job/sync-stream-reports.job';
import { StudyDayArDef } from './study-day/study-day.ar';

/**
 * Модуль потоков: поток и его тема в группе, запись студента и занятия,
 * участник группы студентов, пересмотр выпускников, попытки ввода кодового
 * слова и нумерация потоков школы. Состав — в Def ниже и в `docs/state`.
 */
export const StreamModuleDef = ModuleDef.define({
  name: 'stream',
  label: 'Потоки',
  description: 'Потоки обучения по модулям курсов и участие студентов в них.',
  dependsOn: [
    MemberModuleDef,
    CourseModuleDef,
    TaskModuleDef,
    PolisModuleDef,
    ProjectsModuleDef,
    ReportsModuleDef,
    UserModuleDef,
  ],
  aggregates: [
    StreamArDef,
    StudentArDef,
    EnrollmentAttemptArDef,
    GroupParticipantArDef,
    GroupReviewArDef,
    GroupSetupArDef,
    StreamNumeratorArDef,
    StudyDayArDef,
    StudentReportArDef,
  ],
  useCases: [
    AcceptGroupJoinUcDef,
    CreateStreamUcDef,
    EditStreamUcDef,
    ActivateStreamUcDef,
    CompleteStreamUcDef,
    ArchiveStreamUcDef,
    GetStreamUcDef,
    GetStreamEnrollmentKeyUcDef,
    ListStreamsUcDef,
    ListStreamCardsUcDef,
    GetStreamMembersUcDef,
    GetStreamProgressUcDef,
    GetStreamPresenceUcDef,
    GetStreamStepUcDef,
    GetStreamLessonStepsUcDef,
    PreviewStreamContentSyncUcDef,
    SyncStreamContentUcDef,
    GetCourseUsageUcDef,
    GetCourseOutcomesUcDef,
    ListCourseMentorsUcDef,
    ListStreamMentorsUcDef,
    ListStreamGroupRecipientsUcDef,
    ListStreamGroupExclusionsUcDef,
    ListStreamTopicPlacesUcDef,
    ListTopicWarningRecipientsUcDef,
    ListStreamLearnersUcDef,
    ListAbandonmentRecipientsUcDef,
    GetUserMentoringUcDef,
    EnrollStudentUcDef,
    ApproveEnrollmentRequestUcDef,
    DeclineEnrollmentRequestUcDef,
    ListEnrollmentRequestsUcDef,
    CompleteStepUcDef,
    CompleteStudentUcDef,
    DropStudentUcDef,
    ReinstateStudentUcDef,
    RequestReturnUcDef,
    DeclineReturnRequestUcDef,
    GetStudentProgressUcDef,
    GetStudentHistoryUcDef,
    GetStudentIdleUcDef,
    GetStudentWaitUcDef,
    ListCaseWaitersUcDef,
    KeepStudentUcDef,
    TakePauseUcDef,
    AcceptGroupLeaveUcDef,
    ListGroupExclusionsUcDef,
    ListStudyEndingsUcDef,
    ListTopicChoiceExclusionsUcDef,
    ListOwnStudentsUcDef,
    GetUserStudyUcDef,
    SetNextPreferenceUcDef,
    StartSessionUcDef,
    ContinueSessionUcDef,
    EndSessionUcDef,
    ReturnSessionUcDef,
    GetStudentInStreamUcDef,
    GetStudentUcDef,
    GetEnrollmentAttemptsUcDef,
    ListAlumniReviewUcDef,
    DismissAlumniUcDef,
    KeepAlumniUcDef,
    RequestGroupJoinUcDef,
    ApproveJoinRequestUcDef,
    DeclineJoinRequestUcDef,
    ExcludeOutsiderUcDef,
    KeepOutsiderUcDef,
    AcceptOutsiderLeaveUcDef,
    GetGroupInviteUcDef,
    GetGroupRequestLinkUcDef,
    GetGroupStandingUcDef,
    GetGroupJoinRequestUcDef,
    GetGroupOutsiderUcDef,
    ListGroupOutsidersUcDef,
    ListJoinApprovalsUcDef,
    ListJoinDeclinesUcDef,
    ListOutsiderExclusionsUcDef,
    ListSchoolOrganizersUcDef,
    GetNextStreamNumberUcDef,
    ListStreamRecordsUcDef,
    EraseStreamRecordUcDef,
    ListStudentReportsUcDef,
    EraseStudentReportUcDef,
  ],
  reactions: [
    CreateStreamTopicErDef,
    MarkStreamTopicFinishedErDef,
    OpenJoinRequestTasksErDef,
    CloseJoinRequestTasksErDef,
    OpenOutsiderTasksErDef,
    CloseOutsiderTasksErDef,
    CancelOutsiderTasksErDef,
    OpenEnrollmentRequestTaskErDef,
    CloseEnrollmentRequestTaskErDef,
    OpenReturnRequestTaskErDef,
    CloseReturnRequestTaskErDef,
    OpenStudyStalledTaskErDef,
    OpenStudentIdleTaskErDef,
    CloseIdleTasksErDef,
    OpenOutcomeDueTaskErDef,
    CloseOutcomeDueTaskErDef,
    CloseStartDueTaskErDef,
    SyncStartDueTaskErDef,
    OpenCompletableTaskErDef,
    CloseCompletableTaskErDef,
  ],
  jobs: [
    AnnounceTopicRemovalsJobDef,
    CheckStudentGroupJobDef,
    FinishPolisStepsJobDef,
    InactivitySweepJobDef,
    NoticeLingeringRequestsJobDef,
    NoticeStreamStartsJobDef,
    RemoveStreamTopicsJobDef,
    RequestGroupReviewJobDef,
    SendDaySummariesJobDef,
    SessionSweepJobDef,
    SyncOrganizerTasksJobDef,
    SyncStreamReportsJobDef,
    SyncStudentReportsJobDef,
    SyncStreamTasksJobDef,
    SyncStudentTasksJobDef,
    SyncStudyLessonsJobDef,
  ],
});
