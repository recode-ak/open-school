/** Контракт модуля stream: паспорт, Def UC, события, ошибки и виды (D-45); Policy — по нужде клиентов. */

export { ALUMNI_REVIEW_BATCH } from './alumni-review.const';
export type {
  ContentSyncPlan,
  SnapshotDiff,
  StudentImpact,
  SyncBlocker,
} from './content-sync.types';
export {
  ENROLLMENT_ATTEMPTS_LIMIT,
  ENROLLMENT_LOCK_MS,
} from './enrollment-attempt/enrollment-attempt.const';
export { GetEnrollmentAttemptsUcDef } from './enrollment-attempt/uc/get-enrollment-attempts.uc';
/**
 * Кто: UI «На мне» (строка итога и правило «решение принято» вида
 * `groupOutsider`), экраны решения об участнике без основания.
 * Зачем: решение по участнику, которое отдаёт `getGroupOutsider`.
 */
export {
  type GroupOutsiderStatus,
  GroupOutsiderStatusVo,
} from './group-outsiders.types';
export { CancelOutsiderTasksErDef } from './group-participant/er/cancel-outsider-tasks.er';
export { CloseJoinRequestTasksErDef } from './group-participant/er/close-join-request-tasks.er';
export { CloseOutsiderTasksErDef } from './group-participant/er/close-outsider-tasks.er';
export { OpenJoinRequestTasksErDef } from './group-participant/er/open-join-request-tasks.er';
export { OpenOutsiderTasksErDef } from './group-participant/er/open-outsider-tasks.er';
export { GroupParticipantErrors } from './group-participant/group-participant.errors';
export { GroupParticipantEvents } from './group-participant/group-participant.events';
export type { GroupJoinRequest } from './group-participant/group-participant.state';
export { GroupJoinRequestStatus } from './group-participant/group-participant.state';
/** Кто: тесты сборки (`runners/assembly`), e2e и Job-реализация. Зачем: прогнать «ещё ждёт» по заявкам (ARC-04: снаружи только через контракт). */
export { NoticeLingeringRequestsJobDef } from './group-participant/job/notice-lingering-requests.job';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализация. Зачем: прогнать сверку задач организаторов (ARC-04: снаружи только через контракт). */
export { SyncOrganizerTasksJobDef } from './group-participant/job/sync-organizer-tasks.job';
export { AcceptGroupJoinUcDef } from './group-participant/uc/accept-group-join.uc';
export { AcceptOutsiderLeaveUcDef } from './group-participant/uc/accept-outsider-leave.uc';
export { ApproveJoinRequestUcDef } from './group-participant/uc/approve-join-request.uc';
export { DeclineJoinRequestUcDef } from './group-participant/uc/decline-join-request.uc';
export { ExcludeOutsiderUcDef } from './group-participant/uc/exclude-outsider.uc';
export { GetGroupInviteUcDef } from './group-participant/uc/get-group-invite.uc';
export { GetGroupJoinRequestUcDef } from './group-participant/uc/get-group-join-request.uc';
export { GetGroupOutsiderUcDef } from './group-participant/uc/get-group-outsider.uc';
export { GetGroupRequestLinkUcDef } from './group-participant/uc/get-group-request-link.uc';
export { GetGroupStandingUcDef } from './group-participant/uc/get-group-standing.uc';
export { KeepOutsiderUcDef } from './group-participant/uc/keep-outsider.uc';
export { ListGroupOutsidersUcDef } from './group-participant/uc/list-group-outsiders.uc';
export { ListJoinApprovalsUcDef } from './group-participant/uc/list-join-approvals.uc';
export { ListJoinDeclinesUcDef } from './group-participant/uc/list-join-declines.uc';
export { ListOutsiderExclusionsUcDef } from './group-participant/uc/list-outsider-exclusions.uc';
export { ListSchoolOrganizersUcDef } from './group-participant/uc/list-school-organizers.uc';
export { RequestGroupJoinUcDef } from './group-participant/uc/request-group-join.uc';
export { GroupReviewEvents } from './group-review/group-review.events';
export { RequestGroupReviewJobDef } from './group-review/job/request-group-review.job';
export { GROUP_SETUP_PROBLEMS } from './group-setup/group-setup.const';
export { GroupSetupEvents } from './group-setup/group-setup.events';
export type { GroupSetupProblem } from './group-setup/group-setup.types';
export { CheckStudentGroupJobDef } from './group-setup/job/check-student-group.job';
export * from './status';
export { CloseCompletableTaskErDef } from './stream/er/close-completable-task.er';
export { CloseStartDueTaskErDef } from './stream/er/close-start-due-task.er';
export { CreateStreamTopicErDef } from './stream/er/create-stream-topic.er';
export { MarkStreamTopicFinishedErDef } from './stream/er/mark-stream-topic-finished.er';
export { OpenCompletableTaskErDef } from './stream/er/open-completable-task.er';
export { SyncStartDueTaskErDef } from './stream/er/sync-start-due-task.er';
export { AnnounceTopicRemovalsJobDef } from './stream/job/announce-topic-removals.job';
/** Кто: Job-реализация (`backend/stream`) и её тест. Зачем: реализация по Def задания дня старта (ARC-04: снаружи только через контракт). */
export { NoticeStreamStartsJobDef } from './stream/job/notice-stream-starts.job';
export { RemoveStreamTopicsJobDef } from './stream/job/remove-stream-topics.job';
/** Кто: Job-реализация (`backend/stream`) и её тест. Зачем: реализация по Def сверки задач по потокам (ARC-04: снаружи только через контракт). */
export { SyncStreamTasksJobDef } from './stream/job/sync-stream-tasks.job';
export type { StreamView } from './stream/stream.ar';
export { StreamErrors } from './stream/stream.errors';
export { StreamEvents } from './stream/stream.events';
/**
 * Кто: клиентский код экранов (доступность действий по праву субъекта).
 * Зачем: `StreamPolicy.rules.canCreate` — то же правило, что исполняет UC
 * `createStream`: кнопка «Создать поток» и сервер не расходятся копией условия.
 */
export { StreamPolicy } from './stream/stream.policy';
/** Кто: уведомления о снятом действии (`platform/ui`). Зачем: слово для каждого действия, которое polis может снять, — без копии списка. */
export { STREAM_BEGUN_ACTIONS } from './stream/stream.state';
export { ActivateStreamUcDef } from './stream/uc/activate-stream.uc';
export { ArchiveStreamUcDef } from './stream/uc/archive-stream.uc';
export { CompleteStreamUcDef } from './stream/uc/complete-stream.uc';
export { CreateStreamUcDef } from './stream/uc/create-stream.uc';
export { EditStreamUcDef } from './stream/uc/edit-stream.uc';
export { EraseStreamRecordUcDef } from './stream/uc/erase-stream-record.uc';
export { GetCourseOutcomesUcDef } from './stream/uc/get-course-outcomes.uc';
export { GetCourseUsageUcDef } from './stream/uc/get-course-usage.uc';
export {
  GetStreamUcDef,
  type StreamWithRights,
} from './stream/uc/get-stream.uc';
export {
  GetStreamEnrollmentKeyUcDef,
  type StreamEnrollmentKey,
} from './stream/uc/get-stream-enrollment-key.uc';
export { GetStreamLessonStepsUcDef } from './stream/uc/get-stream-lesson-steps.uc';
export {
  GetStreamMembersUcDef,
  type StreamMembersView,
} from './stream/uc/get-stream-members.uc';
export {
  GetStreamPresenceUcDef,
  type StreamPresence,
} from './stream/uc/get-stream-presence.uc';
export { GetStreamProgressUcDef } from './stream/uc/get-stream-progress.uc';
export { GetStreamStepUcDef } from './stream/uc/get-stream-step.uc';
export { GetUserMentoringUcDef } from './stream/uc/get-user-mentoring.uc';
export { ListAbandonmentRecipientsUcDef } from './stream/uc/list-abandonment-recipients.uc';
export { ListCourseMentorsUcDef } from './stream/uc/list-course-mentors.uc';
export { ListStreamCardsUcDef } from './stream/uc/list-stream-cards.uc';
export { ListStreamGroupExclusionsUcDef } from './stream/uc/list-stream-group-exclusions.uc';
export { ListStreamGroupRecipientsUcDef } from './stream/uc/list-stream-group-recipients.uc';
export { ListStreamLearnersUcDef } from './stream/uc/list-stream-learners.uc';
export { ListStreamMentorsUcDef } from './stream/uc/list-stream-mentors.uc';
export { ListStreamRecordsUcDef } from './stream/uc/list-stream-records.uc';
export { ListStreamTopicPlacesUcDef } from './stream/uc/list-stream-topic-places.uc';
export { ListStreamsUcDef } from './stream/uc/list-streams.uc';
export { ListTopicWarningRecipientsUcDef } from './stream/uc/list-topic-warning-recipients.uc';
export { PreviewStreamContentSyncUcDef } from './stream/uc/preview-stream-content-sync.uc';
export { SyncStreamContentUcDef } from './stream/uc/sync-stream-content.uc';
export { StreamModuleDef } from './stream.module';
export { GetNextStreamNumberUcDef } from './stream-numerator/uc/get-next-stream-number.uc';
export type {
  Standing,
  StreamProgress,
  StreamProgressRow,
  StreamProgressSummary,
} from './stream-progress.types';
/**
 * Кто: UI «На мне» (карточка вида), реакции задач потоков; сборка
 * приложения — зависимость модуля задач `selfTouchedKinds`.
 * Зачем: вид задачи потоков и форма её `refs` — UI разбирает по ним задачу;
 * виды со своей цепочкой касаний не входят в утреннюю сводку.
 */
export {
  STREAM_SELF_TOUCHED_TASK_KINDS,
  STREAM_TASK_KINDS,
  STREAM_WAIT_TASK_KINDS,
  StreamTaskRefs,
} from './stream-tasks.const';
export { CloseEnrollmentRequestTaskErDef } from './student/er/close-enrollment-request-task.er';
export { CloseIdleTasksErDef } from './student/er/close-idle-tasks.er';
export { CloseOutcomeDueTaskErDef } from './student/er/close-outcome-due-task.er';
export { CloseReturnRequestTaskErDef } from './student/er/close-return-request-task.er';
export { OpenEnrollmentRequestTaskErDef } from './student/er/open-enrollment-request-task.er';
export { OpenOutcomeDueTaskErDef } from './student/er/open-outcome-due-task.er';
export { OpenReturnRequestTaskErDef } from './student/er/open-return-request-task.er';
export { OpenStudentIdleTaskErDef } from './student/er/open-student-idle-task.er';
export { OpenStudyStalledTaskErDef } from './student/er/open-study-stalled-task.er';
/** Кто: Job-реализация (`backend/stream`), её тест и тест сборки. Зачем: реализация по Def разбора оборванных действий (ARC-04: снаружи только через контракт). */
export { FinishPolisStepsJobDef } from './student/job/finish-polis-steps.job';
export { InactivitySweepJobDef } from './student/job/inactivity-sweep.job';
export { SessionSweepJobDef } from './student/job/session-sweep.job';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализация. Зачем: прогнать сверку задач по записям студентов (ARC-04: снаружи только через контракт). */
export { SyncStudentTasksJobDef } from './student/job/sync-student-tasks.job';
export { SyncStudyLessonsJobDef } from './student/job/sync-study-lessons.job';
export type { StudentView } from './student/student.ar';
export { StudentErrors } from './student/student.errors';
export { StudentEvents } from './student/student.events';
export type {
  MemberStatus,
  ModuleOutcome,
  StudentStatus,
} from './student/student.state';
/** Кто: уведомления о снятом действии (`platform/ui`). Зачем: слово для каждого действия, которое polis может снять, — без копии списка. */
/**
 * Кто: модуль отзывов (снимок итога модуля в кампании, D-OS-19 Т3 Ф6).
 * Зачем: хранить итог модуля тем же словарём, что запись студента и событие
 * `completed`, — без копии списка.
 */
export { BEGUN_ACTIONS, MODULE_OUTCOMES } from './student/student.state';
export type {
  CompletionResult,
  LagLevel,
  LessonSteps,
  NavigationTree,
  NodeStatus,
  Progress,
  RosterEntry,
  SessionSummary,
  StepHistoryEntry,
  StepNode,
  StepPosition,
  StepTimeBand,
  StudentCard,
  WaitWhat,
} from './student/student.types';
/**
 * Кто: UI учёбы — весть ждущему (`waitNoticed`). Зачем: данные вести тем же
 * словарём «чего ждёт запись», что событие, — без копии списка.
 */
export { WaitWhatVo } from './student/student.types';
export type { StudyEnding } from './student/study-ending.types';
export type { AbandonCause } from './student/study-outcome.types';
/** Кто: UI паузы (хаб, экран срока, карточка). Зачем: формы состояния паузы и сроков «📅» из чтений. */
export type { PauseEnds, PauseState } from './student/study-pauses.types';
export { AcceptGroupLeaveUcDef } from './student/uc/accept-group-leave.uc';
export { ApproveEnrollmentRequestUcDef } from './student/uc/approve-enrollment-request.uc';
export { CompleteStepUcDef } from './student/uc/complete-step.uc';
export { CompleteStudentUcDef } from './student/uc/complete-student.uc';
export { ContinueSessionUcDef } from './student/uc/continue-session.uc';
export { DeclineEnrollmentRequestUcDef } from './student/uc/decline-enrollment-request.uc';
export { DeclineReturnRequestUcDef } from './student/uc/decline-return-request.uc';
export { DismissAlumniUcDef } from './student/uc/dismiss-alumni.uc';
export { DropStudentUcDef } from './student/uc/drop-student.uc';
export { EndSessionUcDef } from './student/uc/end-session.uc';
export { EnrollStudentUcDef } from './student/uc/enroll-student.uc';
export { EraseStudentReportUcDef } from './student/uc/erase-student-report.uc';
export { GetStudentUcDef } from './student/uc/get-student.uc';
export {
  GetStudentHistoryUcDef,
  type StudentHistory,
} from './student/uc/get-student-history.uc';
export { GetStudentIdleUcDef } from './student/uc/get-student-idle.uc';
export { GetStudentInStreamUcDef } from './student/uc/get-student-in-stream.uc';
export {
  GetStudentProgressUcDef,
  type StudentProgress,
} from './student/uc/get-student-progress.uc';
export { GetStudentWaitUcDef } from './student/uc/get-student-wait.uc';
export { GetUserStudyUcDef } from './student/uc/get-user-study.uc';
export { KeepAlumniUcDef } from './student/uc/keep-alumni.uc';
export { KeepStudentUcDef } from './student/uc/keep-student.uc';
export { ListAlumniReviewUcDef } from './student/uc/list-alumni-review.uc';
export { ListCaseWaitersUcDef } from './student/uc/list-case-waiters.uc';
export { ListEnrollmentRequestsUcDef } from './student/uc/list-enrollment-requests.uc';
export { ListGroupExclusionsUcDef } from './student/uc/list-group-exclusions.uc';
export { ListOwnStudentsUcDef } from './student/uc/list-own-students.uc';
export { ListStudentReportsUcDef } from './student/uc/list-student-reports.uc';
/** Кто: модуль отзывов. Зачем: событие исхода или ухода не дошло — окно открыть по чтению. */
export { ListStudyEndingsUcDef } from './student/uc/list-study-endings.uc';
export { ListTopicChoiceExclusionsUcDef } from './student/uc/list-topic-choice-exclusions.uc';
export { ReinstateStudentUcDef } from './student/uc/reinstate-student.uc';
export { RequestReturnUcDef } from './student/uc/request-return.uc';
export { ReturnSessionUcDef } from './student/uc/return-session.uc';
export { SetNextPreferenceUcDef } from './student/uc/set-next-preference.uc';
export { StartSessionUcDef } from './student/uc/start-session.uc';
export { TakePauseUcDef } from './student/uc/take-pause.uc';
export { STUDENT_GROUP_KEY } from './student-group.const';
export type {
  GroupMemberTarget,
  StudentGroupKey,
} from './student-group.types';
export { SyncStudentReportsJobDef } from './student-report/job/sync-student-reports.job';
export {
  type StudentReportLine,
  StudentReportLineVo,
} from './student-report/student-reports.types';
/** Кто: уведомления «Итог дня» (UI) и сборка. Зачем: событие сводки и имя задания. */
export { SendDaySummariesJobDef } from './study-day/job/send-day-summaries.job';
export { SyncStreamReportsJobDef } from './study-day/job/sync-stream-reports.job';
export {
  type ReportEntry,
  type ReportLine,
  ReportLineVo,
} from './study-day/stream-records.types';
export { StudyDayEvents } from './study-day/study-day.events';
export type {
  StudentDay,
  StudyWork,
  YesterdayWork,
} from './study-day/study-day.types';
export { STUDY_LESSON } from './study-tasks.const';
/**
 * Кто: экраны «Напомнить позже», «Срок без занятий» и срока паузы (UI). Зачем:
 * проверить срок до вызова `keepStudent`, `editStream` и `takePause` той же
 * схемой, что у входа UC, и показать дни введённого срока.
 */
export {
  DEFAULT_IDLE_TERM_DAYS,
  KEEP_TERM,
  KeepTermVo,
  PAUSE_TERM,
  PauseTermVo,
  STREAM_IDLE_TERM,
  StreamIdleTermVo,
  StudyTerm,
} from './study-term';
export type {
  UserMentoring,
  UserMentoringRow,
  UserMentoringSummary,
} from './user-mentoring.types';
export type {
  StudyRhythm,
  UserStudy,
  UserStudyRow,
  UserStudySummary,
} from './user-study.types';
