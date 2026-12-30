// Описание фронта платформы (D-UI-117): Def набора, UI-модулей, сторис и
// экранов. Код экранов и представления — пакеты фронта `@o-scl/fe-*`.

export { AnswerInviteStoryDef } from './courses/answer-invite/answer-invite.story';
export { StreamInviteScreenDef } from './courses/answer-invite/stream-invite.screen';
export { WishInvitedNotificationDef } from './courses/answer-invite/wish-invited.notification';
export { BrowseCoursesStoryDef } from './courses/browse-courses/browse-courses.story';
export { CourseCardScreenDef } from './courses/browse-courses/course-card.screen';
export { LessonCardScreenDef } from './courses/browse-courses/lesson-card.screen';
export { ModuleCardScreenDef } from './courses/browse-courses/module-card.screen';
export { ProjectCardScreenDef } from './courses/browse-courses/project-card.screen';
export { StageCardScreenDef } from './courses/browse-courses/stage-card.screen';
export { CoursesUiModuleDef } from './courses/courses.ui-module';
export type {
  CrumbData,
  LessonRowData,
  ModuleRowData,
  PlaceData,
  PositionData,
  ProjectRowData,
  StageRowData,
  StepRowData,
} from './courses/shared/browse-data';
export { WishConfirmedNotificationDef } from './courses/shared/wish-confirmed.notification';
export { WISH_PENDING_NOTE } from './courses/shared/wish-data';
export { CourseWishScreenDef } from './courses/wish-course/course-wish.screen';
export { WishCourseStoryDef } from './courses/wish-course/wish-course.story';
export { ModuleWishScreenDef } from './courses/wish-module/module-wish.screen';
export { WishModuleStoryDef } from './courses/wish-module/wish-module.story';
export { HomeUiModuleDef } from './home/home.ui-module';
export { HomeMenuScreenDef } from './home/open-menu/home-menu.screen';
export { OpenMenuStoryDef } from './home/open-menu/open-menu.story';
export { LearningUiModuleDef } from './learning/learning.ui-module';
export { DaySummaryNotificationDef } from './learning/my-study/day-summary.notification';
export { MyStudyStoryDef } from './learning/my-study/my-study.story';
export { SessionReminderNotificationDef } from './learning/my-study/session-reminder.notification';
export { SessionTimedOutNotificationDef } from './learning/my-study/session-timed-out.notification';
export { StudyHubScreenDef } from './learning/my-study/study-hub.screen';
export { WaitNoticedNotificationDef } from './learning/my-study/wait-noticed.notification';
export { WeekSummaryNotificationDef } from './learning/my-study/week-summary.notification';
export { ResumeStudyStoryDef } from './learning/resume-study/resume-study.story';
export { STALLED_TEXTS } from './learning/resume-study/stalled-data';
export { StudyStalledTaskPlugDef } from './learning/resume-study/study-stalled-task.plug';
export {
  PAUSE_TERM_TEXTS,
  PAUSE_TEXTS,
} from './learning/shared/pause-data';
export type {
  ProgramCurrentStepData,
  ProgramNodeStatusData,
  ProgramPlaceData,
  ProgramSessionData,
  ProgramSessionSummaryData,
  ProgramStepProgressData,
} from './learning/shared/program-data';
export { ProgramLessonScreenDef } from './learning/shared/program-lesson.screen';
export { ProgramProjectScreenDef } from './learning/shared/program-project.screen';
export { ProgramStepScreenDef } from './learning/shared/program-step.screen';
export { StepDoneScreenDef } from './learning/shared/step-done.screen';
export { StreamProgramScreenDef } from './learning/shared/stream-program.screen';
export { StudyProgressScreenDef } from './learning/shared/study-progress.screen';
export type { StudyRecordStateName } from './learning/shared/study-record-state';
export { StudyStepScreenDef } from './learning/shared/study-step.screen';
export { PauseTermScreenDef } from './learning/take-pause/pause-term.screen';
export { TakePauseStoryDef } from './learning/take-pause/take-pause.story';
export { ViewProgramStoryDef } from './learning/view-program/view-program.story';
export { ViewStudentProgressStoryDef } from './learning/view-student-progress/view-student-progress.story';
export { MentoringUiModuleDef } from './mentoring/mentoring.ui-module';
export { MentorStreamsScreenDef } from './mentoring/my-streams/mentor-streams.screen';
export { MyStreamsStoryDef } from './mentoring/my-streams/my-streams.story';
export { OutcomeDueTaskPlugDef } from './mentoring/set-student-outcome/outcome-due-task.plug';
export { SetStudentOutcomeStoryDef } from './mentoring/set-student-outcome/set-student-outcome.story';
export { StudentOutcomeScreenDef } from './mentoring/set-student-outcome/student-outcome.screen';
export { StudentHistoryScreenDef } from './mentoring/view-student-history/student-history.screen';
export { ViewStudentHistoryStoryDef } from './mentoring/view-student-history/view-student-history.story';
export { NOT_RECEIVED } from './not-received';
export { OpenSchoolAgentUi } from './open-school-agent-ui';
export { OpenSchoolUiSetDef } from './open-school-ui.set';
export { PeerReviewUiModuleDef } from './peer-review/peer-review.ui-module';
export { ReadScopeReviewsStoryDef } from './peer-review/read-scope-reviews/read-scope-reviews.story';
export { ReviewAnswerCard } from './peer-review/read-scope-reviews/review-answer-card';
export { ReviewReceivedNotificationDef } from './peer-review/read-scope-reviews/review-received.notification';
export { ReviewRewrittenNotificationDef } from './peer-review/read-scope-reviews/review-rewritten.notification';
export { ScopeReviewsScreenDef } from './peer-review/read-scope-reviews/scope-reviews.screen';
export { ScopeReviewsPolisScreenDef } from './peer-review/read-scope-reviews/scope-reviews-polis.screen';
export { OwnReviewWordNotificationDef } from './peer-review/shared/own-review-word.notification';
export { ReviewCampaignScreenDef } from './peer-review/shared/review-campaign.screen';
export {
  ReviewCard,
  ReviewPersonStatus,
} from './peer-review/shared/review-card';
export { ReviewGuideScreenDef } from './peer-review/shared/review-guide.screen';
export { ReviewHistoryScreenDef } from './peer-review/shared/review-history.screen';
export { ReviewInputScreenDef } from './peer-review/shared/review-input.screen';
export { ReviewOwnWordScreenDef } from './peer-review/shared/review-own-word.screen';
export { REVIEW_PAST } from './peer-review/shared/review-past';
export { ReviewRevisedNotificationDef } from './peer-review/shared/review-revised.notification';
export { ReviewRoundScreenDef } from './peer-review/shared/review-round.screen';
export { REVIEW_ROUNDS } from './peer-review/shared/review-rounds';
export { ReviewWindowClosedNotificationDef } from './peer-review/shared/review-window-closed.notification';
export { ReviewWordsScreenDef } from './peer-review/shared/review-words.screen';
export { ReviewsToldNotificationDef } from './peer-review/shared/reviews-told.notification';
export { RoundLastDayNotificationDef } from './peer-review/shared/round-last-day.notification';
export { RoundMissedNotificationDef } from './peer-review/shared/round-missed.notification';
export { SubjectReviewsTaskPlugDef } from './peer-review/write-fate-reviews/subject-reviews-task.plug';
export { WriteFateReviewsStoryDef } from './peer-review/write-fate-reviews/write-fate-reviews.story';
export { MentorReviewTaskPlugDef } from './peer-review/write-mentee-review/mentor-review-task.plug';
export { WriteMenteeReviewStoryDef } from './peer-review/write-mentee-review/write-mentee-review.story';
export { ReviewHubScreenDef } from './peer-review/write-reviews/review-hub.screen';
export { WriteReviewsStoryDef } from './peer-review/write-reviews/write-reviews.story';
export { RoundEndedTaskPlugDef } from './peer-review/write-round/round-ended-task.plug';
export { RoundLeftTaskPlugDef } from './peer-review/write-round/round-left-task.plug';
export { WriteRoundStoryDef } from './peer-review/write-round/write-round.story';
export { ReviewRoundsScreenDef } from './peer-review/write-round-reviews/review-rounds.screen';
export { WriteRoundReviewsStoryDef } from './peer-review/write-round-reviews/write-round-reviews.story';
export { EditProfileStoryDef } from './profile/edit-profile/edit-profile.story';
export { TimeZoneScreenDef } from './profile/edit-profile/time-zone.screen';
export { ProfileUiModuleDef } from './profile/profile.ui-module';
export {
  ACHIEVEMENT_KINDS,
  type AchievementKind,
  STREAM_ACHIEVEMENT_KINDS,
  type StreamAchievementKind,
} from './profile/shared/achievement-data';
export { MENTORING_STATUSES } from './profile/shared/mentoring-data';
export { ParticipationVo } from './profile/shared/participation-data';
export {
  NamedPersonVo,
  PersonContactVo,
  PersonVo,
} from './profile/shared/person-data';
export { ProfileAuthoringScreenDef } from './profile/shared/profile-authoring.screen';
export { ProfileMentoringScreenDef } from './profile/shared/profile-mentoring.screen';
export { ProfileReviewsScreenDef } from './profile/shared/profile-reviews.screen';
export { ProfileReviewsPolisScreenDef } from './profile/shared/profile-reviews-polis.screen';
export { TIME_ZONE_DATA } from './profile/shared/time-zone-data';
export { ViewAuthoringStoryDef } from './profile/view-authoring/view-authoring.story';
export { ViewMentoringStoryDef } from './profile/view-mentoring/view-mentoring.story';
export { ProfileScreenDef } from './profile/view-profile/profile.screen';
export { ViewProfileStoryDef } from './profile/view-profile/view-profile.story';
export { ViewReviewsStoryDef } from './profile/view-reviews/view-reviews.story';
export { FillQuestionnaireStoryDef } from './questionnaire/fill-questionnaire/fill-questionnaire.story';
export { MovedQuestionnaireTaskPlugDef } from './questionnaire/fill-questionnaire/moved-questionnaire-task.plug';
export { QuestionnaireScreenDef } from './questionnaire/fill-questionnaire/questionnaire.screen';
export { QuestionnaireContinueNotificationDef } from './questionnaire/fill-questionnaire/questionnaire-continue.notification';
export { QuestionnaireTaskPlugDef } from './questionnaire/fill-questionnaire/questionnaire-task.plug';
export { QuestionnaireUiModuleDef } from './questionnaire/questionnaire.ui-module';
export {
  QUESTIONNAIRE_WORDS,
  type QuestionnaireQuestion,
} from './questionnaire/shared/questionnaire-data';
export { ExploreSchoolStoryDef } from './school/explore-school/explore-school.story';
export { SchoolCommunityScreenDef } from './school/explore-school/school-community.screen';
export { SchoolHubScreenDef } from './school/explore-school/school-hub.screen';
export { SchoolInfoScreenDef } from './school/explore-school/school-info.screen';
export { SchoolReviewsScreenDef } from './school/explore-school/school-reviews.screen';
export { SchoolReviewsPolisScreenDef } from './school/explore-school/school-reviews-polis.screen';
export { ABOUT_AGENT_TEXT } from './school/how-agent-works/about-agent.const';
export { AboutAgentScreenDef } from './school/how-agent-works/about-agent.screen';
export { HowAgentWorksStoryDef } from './school/how-agent-works/how-agent-works.story';
export { SchoolUiModuleDef } from './school/school.ui-module';
export { BrowseStreamsStoryDef } from './streams/browse-streams/browse-streams.story';
export { StreamCatalogScreenDef } from './streams/browse-streams/stream-catalog.screen';
export { ChooseNextStoryDef } from './streams/choose-next/choose-next.story';
export { StreamNextScreenDef } from './streams/choose-next/stream-next.screen';
export { StreamNextChosenScreenDef } from './streams/choose-next/stream-next-chosen.screen';
export { STREAM_NEXT_TEXTS } from './streams/choose-next/stream-next-data';
export { StudyOutcomeNotificationDef } from './streams/choose-next/study-outcome.notification';
export { StudyOutcomeChangedNotificationDef } from './streams/choose-next/study-outcome-changed.notification';
export { TopicGroupExcludedNotificationDef } from './streams/choose-next/topic-group-excluded.notification';
export type { TopicGroupExcluded } from './streams/choose-next/topic-group-excluded.types';
export { TopicGroupExcludedOnChoiceNotificationDef } from './streams/choose-next/topic-group-excluded-on-choice.notification';
export { DecideEnrollmentRequestStoryDef } from './streams/decide-enrollment-request/decide-enrollment-request.story';
export { EnrollmentApprovedNotificationDef } from './streams/decide-enrollment-request/enrollment-approved.notification';
export { EnrollmentDeclinedNotificationDef } from './streams/decide-enrollment-request/enrollment-declined.notification';
export { EnrollmentRequestScreenDef } from './streams/decide-enrollment-request/enrollment-request.screen';
export { EnrollmentRequestTaskPlugDef } from './streams/decide-enrollment-request/enrollment-request-task.plug';
export { EnrollmentRequestsScreenDef } from './streams/decide-enrollment-request/enrollment-requests.screen';
export { StudentEnrolledNotificationDef } from './streams/decide-enrollment-request/student-enrolled.notification';
export { GroupJoinApprovedNotificationDef } from './streams/decide-group-join/group-join-approved.notification';
export { GroupJoinDeclinedNotificationDef } from './streams/decide-group-join/group-join-declined.notification';
export { GroupJoinRequestLingeredNotificationDef } from './streams/decide-group-join/group-join-request-lingered.notification';
export { GroupJoinRequestReceivedNotificationDef } from './streams/decide-group-join/group-join-request-received.notification';
export { GroupJoinTaskPlugDef } from './streams/decide-group-join/group-join-task.plug';
export { DecideReturnRequestStoryDef } from './streams/decide-return-request/decide-return-request.story';
export { ReturnDeclinedNotificationDef } from './streams/decide-return-request/return-declined.notification';
export { ReturnRequestScreenDef } from './streams/decide-return-request/return-request.screen';
export { ReturnRequestTaskPlugDef } from './streams/decide-return-request/return-request-task.plug';
export { EnrollInStreamStoryDef } from './streams/enroll-in-stream/enroll-in-stream.story';
export { StreamEnrollScreenDef } from './streams/enroll-in-stream/stream-enroll.screen';
export { StreamEnrolledScreenDef } from './streams/enroll-in-stream/stream-enrolled.screen';
export { KeepStudentStoryDef } from './streams/keep-student/keep-student.story';
export { KeepTermScreenDef } from './streams/keep-student/keep-term.screen';
export { StudentIdleTaskPlugDef } from './streams/keep-student/student-idle-task.plug';
export {
  STUDENT_KEPT_TEXTS,
  StudentKeptNotificationDef,
} from './streams/keep-student/student-kept.notification';
export { LapseRecordedNotificationDef } from './streams/manage-stream/lapse-recorded.notification';
export { LapseReportedNotificationDef } from './streams/manage-stream/lapse-reported.notification';
export { LapseWarningNotificationDef } from './streams/manage-stream/lapse-warning.notification';
export { StreamCompletedNotificationDef } from './streams/manage-stream/stream-completed.notification';
export { StreamLaunchedNotificationDef } from './streams/manage-stream/stream-launched.notification';
export { StreamTopicFinishedNotificationDef } from './streams/manage-stream/stream-topic-finished.notification';
export { StreamTopicWelcomeNotificationDef } from './streams/manage-stream/stream-topic-welcome.notification';
export { StudentGroupLeftNotificationDef } from './streams/manage-stream/student-group-left.notification';
export { StudentLapsedNotificationDef } from './streams/manage-stream/student-lapsed.notification';
export { StudentLeftNotificationDef } from './streams/manage-stream/student-left.notification';
export { TopicRemovalSoonNotificationDef } from './streams/manage-stream/topic-removal-soon.notification';
export { NewStreamStoryDef } from './streams/new-stream/new-stream.story';
export { StreamCreateScreenDef } from './streams/new-stream/stream-create.screen';
export { StreamModulePickScreenDef } from './streams/new-stream/stream-module-pick.screen';
export { StudentReinstatedNotificationDef } from './streams/reinstate-student/student-reinstated.notification';
export { RequestReturnStoryDef } from './streams/request-return/request-return.story';
export { ReturnRequestConfirmScreenDef } from './streams/request-return/return-request-confirm.screen';
export { ReturnRequestSentScreenDef } from './streams/request-return/return-request-sent.screen';
export { AlumniGroupExcludedNotificationDef } from './streams/review-alumni/alumni-group-excluded.notification';
export { AlumniReviewScreenDef } from './streams/review-alumni/alumni-review.screen';
export { AlumniReviewDueNotificationDef } from './streams/review-alumni/alumni-review-due.notification';
export { ReviewAlumniStoryDef } from './streams/review-alumni/review-alumni.story';
export { GroupOutsiderExcludedNotificationDef } from './streams/review-outsiders/group-outsider-excluded.notification';
export { GroupOutsiderTaskPlugDef } from './streams/review-outsiders/group-outsider-task.plug';
export { GroupOutsidersScreenDef } from './streams/review-outsiders/group-outsiders.screen';
export { ReviewOutsidersStoryDef } from './streams/review-outsiders/review-outsiders.story';
export type {
  CancelledAction,
  CancelledNotice,
} from './streams/shared/cancelled-data';
export { STREAM_ENROLL_TEXTS } from './streams/shared/enroll-data';
export { GROUP_INVITE_TEXTS } from './streams/shared/group-invite-data';
export {
  DROP_STUDY_AFTER,
  DROP_STUDY_AFTER_ENROLLING,
  GROUP_LEAVE_LINE,
  IDLE_MENTOR_ADVICE,
  IDLE_PAUSE_TEXTS,
  KEEP_TERM_TEXTS,
} from './streams/shared/idle-data';
export { LAPSE_PAUSE_TEXTS } from './streams/shared/lapse-data';
export {
  PAUSE_REPORTED_TEXTS,
  PauseReportedNotificationDef,
} from './streams/shared/pause-reported.notification';
export { REQUEST_QUESTIONNAIRE_TEXTS } from './streams/shared/request-questionnaire-data';
export {
  RETURN_DECISION_TEXTS,
  RETURN_REQUEST_TEXTS,
} from './streams/shared/return-request-data';
export { StreamActionCancelledNotificationDef } from './streams/shared/stream-action-cancelled.notification';
export { STREAM_INSIDE_OPEN } from './streams/shared/stream-complete-data';
export { StreamDaySummaryNotificationDef } from './streams/shared/stream-day-summary.notification';
export { START_DUE_TEXTS } from './streams/shared/stream-launch-data';
export { STREAM_UNSURE_TEXTS } from './streams/shared/stream-unsure-data';
export { StreamWeekSummaryNotificationDef } from './streams/shared/stream-week-summary.notification';
export { StudentActionCancelledNotificationDef } from './streams/shared/student-action-cancelled.notification';
export {
  GROUP_EXCLUDED_TEXTS,
  GROUP_OUTSIDER_NOTES,
  GROUP_REQUEST_TEXTS,
} from './streams/shared/student-group-data';
export { TERM_TEXTS } from './streams/shared/term-data';
export { StreamsUiModuleDef } from './streams/streams.ui-module';
export { StudentGroupSetupNotificationDef } from './streams/student-group/student-group-setup.notification';
export { RequestQuestionnaireScreenDef } from './streams/view-request-questionnaire/request-questionnaire.screen';
export { ViewRequestQuestionnaireStoryDef } from './streams/view-request-questionnaire/view-request-questionnaire.story';
export { CompletableTaskPlugDef } from './streams/view-stream/completable-task.plug';
export { StartDueTaskPlugDef } from './streams/view-stream/start-due-task.plug';
export { StreamCardScreenDef } from './streams/view-stream/stream-card.screen';
export { StreamDetailsScreenDef } from './streams/view-stream/stream-details.screen';
export { StreamEditScreenDef } from './streams/view-stream/stream-edit.screen';
export { StreamIdleTermScreenDef } from './streams/view-stream/stream-idle-term.screen';
export { StreamLeftScreenDef } from './streams/view-stream/stream-left.screen';
export { ViewStreamStoryDef } from './streams/view-stream/view-stream.story';
export { StreamCompareScreenDef } from './streams/view-stream-students/stream-compare.screen';
export { StudentCardScreenDef } from './streams/view-stream-students/student-card.screen';
export { ViewStreamStudentsStoryDef } from './streams/view-stream-students/view-stream-students.story';
export { TaskKindSocketDef } from './tasks/shared/task-kind.socket';
export { TasksUiModuleDef } from './tasks/tasks.ui-module';
export { MyTasksScreenDef } from './tasks/view-my-tasks/my-tasks.screen';
export { NewCaseNotificationDef } from './tasks/view-my-tasks/new-case.notification';
export { TasksReminderNotificationDef } from './tasks/view-my-tasks/tasks-reminder.notification';
export { ViewMyTasksStoryDef } from './tasks/view-my-tasks/view-my-tasks.story';
// gen:exports
