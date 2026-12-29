import type {
  OpenSchoolSubject,
  SchoolRole,
} from '@o-scl/domain/member/contract';
import type { TaskTurns } from '@o-scl/domain/projects/contract';
import { StreamModuleDef } from '@o-scl/domain/stream';
import type { LocalZone } from '@o-scl/kernel';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import type { EnrollmentAttemptRepo } from './enrollment-attempt/enrollment-attempt.repo';
import { GetEnrollmentAttemptsUc } from './enrollment-attempt/uc/get-enrollment-attempts.uc';
import { CancelOutsiderTasksEr } from './group-participant/er/cancel-outsider-tasks.er';
import { CloseJoinRequestTasksEr } from './group-participant/er/close-join-request-tasks.er';
import { CloseOutsiderTasksEr } from './group-participant/er/close-outsider-tasks.er';
import { OpenJoinRequestTasksEr } from './group-participant/er/open-join-request-tasks.er';
import { OpenOutsiderTasksEr } from './group-participant/er/open-outsider-tasks.er';
import type { GroupParticipantRepo } from './group-participant/group-participant.repo';
import { NoticeLingeringRequestsJob } from './group-participant/job/notice-lingering-requests.job';
import { SyncOrganizerTasksJob } from './group-participant/job/sync-organizer-tasks.job';
import { AcceptGroupJoinUc } from './group-participant/uc/accept-group-join.uc';
import { AcceptOutsiderLeaveUc } from './group-participant/uc/accept-outsider-leave.uc';
import { ApproveJoinRequestUc } from './group-participant/uc/approve-join-request.uc';
import { DeclineJoinRequestUc } from './group-participant/uc/decline-join-request.uc';
import { ExcludeOutsiderUc } from './group-participant/uc/exclude-outsider.uc';
import { GetGroupInviteUc } from './group-participant/uc/get-group-invite.uc';
import { GetGroupJoinRequestUc } from './group-participant/uc/get-group-join-request.uc';
import { GetGroupOutsiderUc } from './group-participant/uc/get-group-outsider.uc';
import { GetGroupRequestLinkUc } from './group-participant/uc/get-group-request-link.uc';
import { GetGroupStandingUc } from './group-participant/uc/get-group-standing.uc';
import { KeepOutsiderUc } from './group-participant/uc/keep-outsider.uc';
import { ListGroupOutsidersUc } from './group-participant/uc/list-group-outsiders.uc';
import { ListJoinApprovalsUc } from './group-participant/uc/list-join-approvals.uc';
import { ListJoinDeclinesUc } from './group-participant/uc/list-join-declines.uc';
import { ListOutsiderExclusionsUc } from './group-participant/uc/list-outsider-exclusions.uc';
import { ListSchoolOrganizersUc } from './group-participant/uc/list-school-organizers.uc';
import { RequestGroupJoinUc } from './group-participant/uc/request-group-join.uc';
import type { GroupReviewRepo } from './group-review/group-review.repo';
import { RequestGroupReviewJob } from './group-review/job/request-group-review.job';
import type { GroupSetupRepo } from './group-setup/group-setup.repo';
import type { GroupSetupPort } from './group-setup/group-setup.types';
import { CheckStudentGroupJob } from './group-setup/job/check-student-group.job';
import type { SchoolPolis } from './polis/school-polis.types';
import { CloseCompletableTaskEr } from './stream/er/close-completable-task.er';
import { CloseStartDueTaskEr } from './stream/er/close-start-due-task.er';
import { CreateStreamTopicEr } from './stream/er/create-stream-topic.er';
import { MarkStreamTopicFinishedEr } from './stream/er/mark-stream-topic-finished.er';
import { OpenCompletableTaskEr } from './stream/er/open-completable-task.er';
import { SyncStartDueTaskEr } from './stream/er/sync-start-due-task.er';
import { AnnounceTopicRemovalsJob } from './stream/job/announce-topic-removals.job';
import { NoticeStreamStartsJob } from './stream/job/notice-stream-starts.job';
import { RemoveStreamTopicsJob } from './stream/job/remove-stream-topics.job';
import { SyncStreamTasksJob } from './stream/job/sync-stream-tasks.job';
import type { StreamRepo } from './stream/stream.repo';
import { ActivateStreamUc } from './stream/uc/activate-stream.uc';
import { ArchiveStreamUc } from './stream/uc/archive-stream.uc';
import { CompleteStreamUc } from './stream/uc/complete-stream.uc';
import { CreateStreamUc } from './stream/uc/create-stream.uc';
import { EditStreamUc } from './stream/uc/edit-stream.uc';
import { EraseStreamRecordUc } from './stream/uc/erase-stream-record.uc';
import { GetCourseOutcomesUc } from './stream/uc/get-course-outcomes.uc';
import { GetCourseUsageUc } from './stream/uc/get-course-usage.uc';
import { GetStreamUc } from './stream/uc/get-stream.uc';
import { GetStreamEnrollmentKeyUc } from './stream/uc/get-stream-enrollment-key.uc';
import { GetStreamLessonStepsUc } from './stream/uc/get-stream-lesson-steps.uc';
import { GetStreamMembersUc } from './stream/uc/get-stream-members.uc';
import { GetStreamPresenceUc } from './stream/uc/get-stream-presence.uc';
import { GetStreamProgressUc } from './stream/uc/get-stream-progress.uc';
import { GetStreamStepUc } from './stream/uc/get-stream-step.uc';
import { GetUserMentoringUc } from './stream/uc/get-user-mentoring.uc';
import { ListAbandonmentRecipientsUc } from './stream/uc/list-abandonment-recipients.uc';
import { ListCourseMentorsUc } from './stream/uc/list-course-mentors.uc';
import { ListStreamCardsUc } from './stream/uc/list-stream-cards.uc';
import { ListStreamGroupExclusionsUc } from './stream/uc/list-stream-group-exclusions.uc';
import { ListStreamGroupRecipientsUc } from './stream/uc/list-stream-group-recipients.uc';
import { ListStreamLearnersUc } from './stream/uc/list-stream-learners.uc';
import { ListStreamMentorsUc } from './stream/uc/list-stream-mentors.uc';
import { ListStreamRecordsUc } from './stream/uc/list-stream-records.uc';
import { ListStreamTopicPlacesUc } from './stream/uc/list-stream-topic-places.uc';
import { ListStreamsUc } from './stream/uc/list-streams.uc';
import { ListTopicWarningRecipientsUc } from './stream/uc/list-topic-warning-recipients.uc';
import { PreviewStreamContentSyncUc } from './stream/uc/preview-stream-content-sync.uc';
import { SyncStreamContentUc } from './stream/uc/sync-stream-content.uc';
import type { StreamNumeratorRepo } from './stream-numerator/stream-numerator.repo';
import { GetNextStreamNumberUc } from './stream-numerator/uc/get-next-stream-number.uc';
import { CloseEnrollmentRequestTaskEr } from './student/er/close-enrollment-request-task.er';
import { CloseIdleTasksEr } from './student/er/close-idle-tasks.er';
import { CloseOutcomeDueTaskEr } from './student/er/close-outcome-due-task.er';
import { CloseReturnRequestTaskEr } from './student/er/close-return-request-task.er';
import { OpenEnrollmentRequestTaskEr } from './student/er/open-enrollment-request-task.er';
import { OpenOutcomeDueTaskEr } from './student/er/open-outcome-due-task.er';
import { OpenReturnRequestTaskEr } from './student/er/open-return-request-task.er';
import { OpenStudentIdleTaskEr } from './student/er/open-student-idle-task.er';
import { OpenStudyStalledTaskEr } from './student/er/open-study-stalled-task.er';
import { FinishPolisStepsJob } from './student/job/finish-polis-steps.job';
import { InactivitySweepJob } from './student/job/inactivity-sweep.job';
import { SessionSweepJob } from './student/job/session-sweep.job';
import { SyncStudentTasksJob } from './student/job/sync-student-tasks.job';
import { SyncStudyLessonsJob } from './student/job/sync-study-lessons.job';
import type { StudentRepo } from './student/student.repo';
import { AcceptGroupLeaveUc } from './student/uc/accept-group-leave.uc';
import { ApproveEnrollmentRequestUc } from './student/uc/approve-enrollment-request.uc';
import { CompleteStepUc } from './student/uc/complete-step.uc';
import { CompleteStudentUc } from './student/uc/complete-student.uc';
import { ContinueSessionUc } from './student/uc/continue-session.uc';
import { DeclineEnrollmentRequestUc } from './student/uc/decline-enrollment-request.uc';
import { DeclineReturnRequestUc } from './student/uc/decline-return-request.uc';
import { DismissAlumniUc } from './student/uc/dismiss-alumni.uc';
import { DropStudentUc } from './student/uc/drop-student.uc';
import { EndSessionUc } from './student/uc/end-session.uc';
import { EnrollStudentUc } from './student/uc/enroll-student.uc';
import { EraseStudentReportUc } from './student/uc/erase-student-report.uc';
import { GetStudentUc } from './student/uc/get-student.uc';
import { GetStudentHistoryUc } from './student/uc/get-student-history.uc';
import { GetStudentIdleUc } from './student/uc/get-student-idle.uc';
import { GetStudentInStreamUc } from './student/uc/get-student-in-stream.uc';
import { GetStudentProgressUc } from './student/uc/get-student-progress.uc';
import { GetStudentWaitUc } from './student/uc/get-student-wait.uc';
import { GetUserStudyUc } from './student/uc/get-user-study.uc';
import { KeepAlumniUc } from './student/uc/keep-alumni.uc';
import { KeepStudentUc } from './student/uc/keep-student.uc';
import { ListAlumniReviewUc } from './student/uc/list-alumni-review.uc';
import { ListCaseWaitersUc } from './student/uc/list-case-waiters.uc';
import { ListEnrollmentRequestsUc } from './student/uc/list-enrollment-requests.uc';
import { ListGroupExclusionsUc } from './student/uc/list-group-exclusions.uc';
import { ListOwnStudentsUc } from './student/uc/list-own-students.uc';
import { ListStudentReportsUc } from './student/uc/list-student-reports.uc';
import { ListStudyEndingsUc } from './student/uc/list-study-endings.uc';
import { ListTopicChoiceExclusionsUc } from './student/uc/list-topic-choice-exclusions.uc';
import { ReinstateStudentUc } from './student/uc/reinstate-student.uc';
import { RequestReturnUc } from './student/uc/request-return.uc';
import { ReturnSessionUc } from './student/uc/return-session.uc';
import { SetNextPreferenceUc } from './student/uc/set-next-preference.uc';
import { StartSessionUc } from './student/uc/start-session.uc';
import { TakePauseUc } from './student/uc/take-pause.uc';
import { SyncStudentReportsJob } from './student-report/job/sync-student-reports.job';
import type { StudentReportRepo } from './student-report/student-report.repo';
import { SendDaySummariesJob } from './study-day/job/send-day-summaries.job';
import { SyncStreamReportsJob } from './study-day/job/sync-stream-reports.job';
import type { StudyDayRepo } from './study-day/study-day.repo';
import type { StreamTopicsPort } from './topics/stream-topics.types';

/** Субъект потока: права спрашиваются у `OpenSchoolSubject` (`StreamPolicy`). */
export type StreamUser = OpenSchoolSubject;

/**
 * Порт школы для модуля потоков: роли человека (основание остаться в группе
 * студентов), организаторы — получатели групповых уведомлений, и ссылка школы
 * на группу студентов. Зависимость модуля, не `dependsOn` Def.
 */
export type SchoolRosterPort = {
  organizerIds(): readonly string[];
  rolesOf(userId: string): readonly SchoolRole[];
  /** Ссылка школы на группу студентов; не задана — кнопки входа нет. */
  groupInviteUrl(): string | undefined;
};

/**
 * Резолвер модуля: фасад `course` (`facades`, UC в `calls`), репозитории,
 * школа приложения и её зона (день старта — день школы, ARC-14).
 * `topicLifetimeDays` — срок жизни темы завершённого потока;
 * `alumniReviewMonths` — срок пересмотра выпускника школы;
 * `groupReviews` — круг пересмотра выпускников, одна запись на школу;
 * `streamNumerators` — нумератор потоков школы;
 * `studyDays` — учебные дни потоков: о каких дне и потоке сводка уже ушла;
 * `streamNumberBase` — последний номер потока «до системы»: от него считается
 * первый номер новой школы, после первой выдачи инертен;
 * `topics` — держатель порта тем, адаптер бота привязывается позже;
 * `groupSetups` — итог проверки группы студентов, одна запись на школу;
 * `groupSetup` — держатель порта настроек группы, адаптер бота — позже.
 */
export type StreamDeps = ModuleDeps & {
  readonly streams: StreamRepo;
  readonly students: StudentRepo;
  readonly participants: GroupParticipantRepo;
  readonly attempts: EnrollmentAttemptRepo;
  readonly schoolId: string;
  readonly school: SchoolRosterPort;
  readonly schoolZone: LocalZone;
  readonly topicLifetimeDays: number;
  readonly alumniReviewMonths: number;
  readonly groupReviews: GroupReviewRepo;
  readonly streamNumerators: StreamNumeratorRepo;
  readonly studyDays: StudyDayRepo;
  readonly studentReports: StudentReportRepo;
  readonly streamNumberBase: number;
  /** Где в polis живут потоки школы. */
  readonly polis: SchoolPolis;
  readonly topics: StreamTopicsPort;
  readonly groupSetups: GroupSetupRepo;
  readonly groupSetup: GroupSetupPort;
  /** Очереди по именам — одни на приложение; учёба держит `study.lesson`. */
  readonly taskTurns: TaskTurns;
};

/**
 * Карта «Def → класс» модуля stream (API-05): реакции — тема потока и
 * задачи организаторов по заявке в группу; Jobs — бездействующие студенты,
 * занятия, удаление тем по сроку, проверка группы, пересмотр выпускников, вечерние
 * сводки и «ещё ждёт» по долгим заявкам в группу.
 */
export const streamMap = {
  useCases: {
    acceptGroupJoin: AcceptGroupJoinUc,
    createStream: CreateStreamUc,
    editStream: EditStreamUc,
    activateStream: ActivateStreamUc,
    completeStream: CompleteStreamUc,
    archiveStream: ArchiveStreamUc,
    getStream: GetStreamUc,
    getStreamEnrollmentKey: GetStreamEnrollmentKeyUc,
    listStreams: ListStreamsUc,
    listStreamCards: ListStreamCardsUc,
    getStreamMembers: GetStreamMembersUc,
    getStreamProgress: GetStreamProgressUc,
    getStreamPresence: GetStreamPresenceUc,
    getStreamStep: GetStreamStepUc,
    getStreamLessonSteps: GetStreamLessonStepsUc,
    previewStreamContentSync: PreviewStreamContentSyncUc,
    syncStreamContent: SyncStreamContentUc,
    getCourseUsage: GetCourseUsageUc,
    getCourseOutcomes: GetCourseOutcomesUc,
    listCourseMentors: ListCourseMentorsUc,
    listStreamMentors: ListStreamMentorsUc,
    listStreamGroupRecipients: ListStreamGroupRecipientsUc,
    listStreamGroupExclusions: ListStreamGroupExclusionsUc,
    listStreamTopicPlaces: ListStreamTopicPlacesUc,
    listTopicWarningRecipients: ListTopicWarningRecipientsUc,
    listStreamLearners: ListStreamLearnersUc,
    listAbandonmentRecipients: ListAbandonmentRecipientsUc,
    enrollStudent: EnrollStudentUc,
    approveEnrollmentRequest: ApproveEnrollmentRequestUc,
    declineEnrollmentRequest: DeclineEnrollmentRequestUc,
    listEnrollmentRequests: ListEnrollmentRequestsUc,
    completeStep: CompleteStepUc,
    completeStudent: CompleteStudentUc,
    dropStudent: DropStudentUc,
    reinstateStudent: ReinstateStudentUc,
    requestReturn: RequestReturnUc,
    declineReturnRequest: DeclineReturnRequestUc,
    getStudentProgress: GetStudentProgressUc,
    getStudentHistory: GetStudentHistoryUc,
    getStudentIdle: GetStudentIdleUc,
    getStudentWait: GetStudentWaitUc,
    listCaseWaiters: ListCaseWaitersUc,
    keepStudent: KeepStudentUc,
    takePause: TakePauseUc,
    acceptGroupLeave: AcceptGroupLeaveUc,
    listGroupExclusions: ListGroupExclusionsUc,
    listStudyEndings: ListStudyEndingsUc,
    listTopicChoiceExclusions: ListTopicChoiceExclusionsUc,
    setNextPreference: SetNextPreferenceUc,
    startSession: StartSessionUc,
    continueSession: ContinueSessionUc,
    endSession: EndSessionUc,
    returnSession: ReturnSessionUc,
    getStudentInStream: GetStudentInStreamUc,
    getStudent: GetStudentUc,
    listOwnStudents: ListOwnStudentsUc,
    getUserStudy: GetUserStudyUc,
    getUserMentoring: GetUserMentoringUc,
    getEnrollmentAttempts: GetEnrollmentAttemptsUc,
    listAlumniReview: ListAlumniReviewUc,
    dismissAlumni: DismissAlumniUc,
    keepAlumni: KeepAlumniUc,
    requestGroupJoin: RequestGroupJoinUc,
    approveJoinRequest: ApproveJoinRequestUc,
    declineJoinRequest: DeclineJoinRequestUc,
    excludeOutsider: ExcludeOutsiderUc,
    keepOutsider: KeepOutsiderUc,
    acceptOutsiderLeave: AcceptOutsiderLeaveUc,
    getGroupJoinRequest: GetGroupJoinRequestUc,
    getGroupOutsider: GetGroupOutsiderUc,
    getGroupInvite: GetGroupInviteUc,
    getGroupRequestLink: GetGroupRequestLinkUc,
    getGroupStanding: GetGroupStandingUc,
    listGroupOutsiders: ListGroupOutsidersUc,
    listJoinApprovals: ListJoinApprovalsUc,
    listJoinDeclines: ListJoinDeclinesUc,
    listOutsiderExclusions: ListOutsiderExclusionsUc,
    listSchoolOrganizers: ListSchoolOrganizersUc,
    getNextStreamNumber: GetNextStreamNumberUc,
    listStreamRecords: ListStreamRecordsUc,
    eraseStreamRecord: EraseStreamRecordUc,
    listStudentReports: ListStudentReportsUc,
    eraseStudentReport: EraseStudentReportUc,
  },
  reactions: {
    createStreamTopic: CreateStreamTopicEr,
    markStreamTopicFinished: MarkStreamTopicFinishedEr,
    openJoinRequestTasks: OpenJoinRequestTasksEr,
    closeJoinRequestTasks: CloseJoinRequestTasksEr,
    openOutsiderTasks: OpenOutsiderTasksEr,
    closeOutsiderTasks: CloseOutsiderTasksEr,
    cancelOutsiderTasks: CancelOutsiderTasksEr,
    openEnrollmentRequestTask: OpenEnrollmentRequestTaskEr,
    closeEnrollmentRequestTask: CloseEnrollmentRequestTaskEr,
    openReturnRequestTask: OpenReturnRequestTaskEr,
    closeReturnRequestTask: CloseReturnRequestTaskEr,
    openStudyStalledTask: OpenStudyStalledTaskEr,
    openStudentIdleTask: OpenStudentIdleTaskEr,
    closeIdleTasks: CloseIdleTasksEr,
    openOutcomeDueTask: OpenOutcomeDueTaskEr,
    closeOutcomeDueTask: CloseOutcomeDueTaskEr,
    closeStartDueTask: CloseStartDueTaskEr,
    syncStartDueTask: SyncStartDueTaskEr,
    openCompletableTask: OpenCompletableTaskEr,
    closeCompletableTask: CloseCompletableTaskEr,
  },
  jobs: {
    checkStudentGroup: CheckStudentGroupJob,
    finishPolisSteps: FinishPolisStepsJob,
    inactivitySweep: InactivitySweepJob,
    announceTopicRemovals: AnnounceTopicRemovalsJob,
    noticeLingeringRequests: NoticeLingeringRequestsJob,
    noticeStreamStarts: NoticeStreamStartsJob,
    removeStreamTopics: RemoveStreamTopicsJob,
    requestGroupReview: RequestGroupReviewJob,
    sendDaySummaries: SendDaySummariesJob,
    syncStreamReports: SyncStreamReportsJob,
    syncStudentReports: SyncStudentReportsJob,
    sessionSweep: SessionSweepJob,
    syncOrganizerTasks: SyncOrganizerTasksJob,
    syncStreamTasks: SyncStreamTasksJob,
    syncStudentTasks: SyncStudentTasksJob,
    syncStudyLessons: SyncStudyLessonsJob,
  },
} satisfies ModuleMap<typeof StreamModuleDef, StreamDeps, StreamUser>;

/**
 * Модуль потоков: поток, студент, участник группы студентов, попытки кодового
 * слова и нумератор потоков школы на своих репозиториях.
 */
export function createStreamModule(deps: StreamDeps) {
  return new ModuleFromDef<typeof StreamModuleDef, StreamDeps, StreamUser>(
    StreamModuleDef,
    streamMap,
    deps,
  );
}
