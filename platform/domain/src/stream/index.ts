// Domain слой модуля stream (@o-scl/domain/stream)
export * from './abandonment-recipients.dqs';
export * from './alumni-review.const';
export * from './alumni-review.dqs';
export type {
  AlumniCandidate,
  AlumniDue,
  AlumniReviewTerm,
} from './alumni-review.types';
export * from './begun-study';
export * from './content-sync.types';
export * from './contract';
export * from './course-mentors.dqs';
export type { ModuleCourses } from './course-mentors.types';
export * from './course-outcomes.dqs';
export type { CourseOutcomes } from './course-outcomes.types';
export * from './course-usage.dqs';
export type { CourseUsage } from './course-usage.types';
export * from './enrollment-attempt/enrollment-attempt.ar';
export * from './enrollment-attempt/enrollment-attempt.const';
export type { EnrollmentAttemptState } from './enrollment-attempt/enrollment-attempt.state';
export * from './enrollment-attempt/enrollment-attempt.types';
export * from './group-admission.dcs';
export * from './group-bases.dqs';
export * from './group-exclusions.dqs';
export * from './group-outsider-status.dqs';
export * from './group-outsiders.dqs';
export type {
  GroupOutsider,
  GroupOutsiderCandidate,
} from './group-outsiders.types';
export * from './group-participant/group-participant.ar';
export { GroupParticipantPolicy } from './group-participant/group-participant.policy';
export type { GroupParticipantState } from './group-participant/group-participant.state';
export * from './group-participant/group-participant.types';
export * from './group-participant-tasks';
export * from './group-review/group-review.ar';
export type { GroupReviewState } from './group-review/group-review.state';
export * from './group-review/group-review.types';
export * from './group-setup/group-setup.ar';
export type { GroupSetupState } from './group-setup/group-setup.state';
export * from './group-setup/group-setup.types';
export { IdleSweepTime } from './idle-sweep-time';
export * from './leaving-words';
export * from './own-student.dqs';
export * from './passed-modules.dqs';
export * from './school-day';
export * from './school-student.dqs';
export * from './session-switch.dcs';
export * from './snapshot-diff.dqs';
export * from './state';
export * from './step-completion.dcs';
export * from './stream/stream.ar';
export { StreamPolicy } from './stream/stream.policy';
export { StreamRules } from './stream/stream.rules';
export type { StreamState } from './stream/stream.state';
export type {
  CompletionBlockers,
  PendingRequest,
  StartDue,
  StepPlace,
  StreamStudentFact,
} from './stream/stream.types';
export * from './stream/stream-polis.const';
export * from './stream/stream-polis-name';
export * from './stream/stream-record';
export * from './stream/stream-record.types';
export * from './stream/stream-topic-title';
export * from './stream-content-sync.dcs';
export * from './stream-finish.dcs';
export * from './stream-group-recipients.dqs';
export * from './stream-holds.dqs';
export type { AwaitedReviews, PolisTask } from './stream-holds.types';
export * from './stream-launch.dcs';
export * from './stream-lesson-steps.dqs';
export * from './stream-members.dqs';
export * from './stream-numerator/stream-numerator.ar';
export type { StreamNumeratorState } from './stream-numerator/stream-numerator.state';
export * from './stream-numerator/stream-numerator.types';
export type {
  StreamPolisIds,
  StreamPolisNow,
  StreamPolisPlan,
  StreamPolisStep,
} from './stream-polis.types';
export * from './stream-polis-acts';
export * from './stream-polis-moves';
export * from './stream-polis-result';
export * from './stream-polis-summary';
export * from './stream-progress.dqs';
export * from './stream-progress.types';
export * from './stream-progress-summary';
export * from './stream-tasks';
export { REVIEW_TASK_PREFIX } from './stream-tasks.const';
export * from './stream-topic-leavers.dqs';
export type { TopicLeaverCandidate } from './stream-topic-leavers.types';
export * from './student/job/finish-polis-steps.job';
export * from './student/job/inactivity-sweep.job';
export * from './student/job/session-sweep.job';
export { PauseEndedAnswer } from './student/pause-ended-answer';
export * from './student/student.ar';
export { StudentPolicy } from './student/student.policy';
export { StudentRules } from './student/student.rules';
export { StudentState } from './student/student.state';
export * from './student/student.types';
export * from './student/student-polis.const';
export * from './student/student-polis-steps';
export * from './student/student-record';
export * from './student/student-record.types';
export * from './student/study-ending.types';
export * from './student/study-pauses.types';
export * from './student-finish.dcs';
export * from './student-group.const';
export type {
  GroupBasis,
  GroupBasisFacts,
  GroupPersonFacts,
} from './student-group.types';
export * from './student-idle-facts';
export * from './student-place.dqs';
export * from './student-progress.dqs';
export * from './student-reinstatement.dcs';
export { ProgramText } from './student-report/program-text';
export { ProjectDayText } from './student-report/project-day-text';
export { ProjectWeekText } from './student-report/project-week-text';
export { ReportGoals } from './student-report/report-goals';
export {
  StudentReportAr,
  StudentReportArDef,
} from './student-report/student-report.ar';
export type { StudentReportState } from './student-report/student-report.state';
export type {
  CreateStudentReport,
  ReportPeriod,
  StudentReportKind,
} from './student-report/student-report.types';
export * from './student-tasks';
export * from './student-tasks.types';
export * from './student-work.dqs';
export { ReportDays } from './study-day/report-days';
export { ReportWeeks } from './study-day/report-weeks';
export { StreamDayReport } from './study-day/stream-day-report';
export { StreamWeekReport } from './study-day/stream-week-report';
export { StudyDayAr, StudyDayArDef } from './study-day/study-day.ar';
export type { StudyDayState } from './study-day/study-day.state';
export type {
  DayReportStatus,
  DaySpan,
  ReportSettlement,
  ReportSpans,
  StreamDaySummary,
  StudentDaySummary,
  StudentWork,
} from './study-day/study-day.types';
export { StudyEvening } from './study-day/study-evening';
export { StudyWeek } from './study-day/study-week';
export type { StreamWeekSummary } from './study-day/study-week.types';
export * from './study-day.dqs';
export * from './study-goals.dcs';
export type * from './study-goals.types';
export * from './study-tasks.const';
export * from './study-week.dqs';
export type { OpeningTask, TaskChange } from './task-change.types';
export * from './user-mentoring.dqs';
export * from './user-study.dqs';
export const STREAM_DOMAIN_VERSION = '1.0.0';
