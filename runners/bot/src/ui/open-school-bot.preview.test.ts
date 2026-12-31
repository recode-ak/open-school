import { describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { REVIEW_TEXT_MAX_LENGTH } from '@o-scl/domain/peer-review/contract';
import { StudentErrors } from '@o-scl/domain/stream/contract';
import {
  AboutAgentScreenDef,
  AlumniGroupExcludedNotificationDef,
  AlumniReviewDueNotificationDef,
  AlumniReviewScreenDef,
  CourseCardScreenDef,
  CourseWishScreenDef,
  DaySummaryNotificationDef,
  EnrollmentApprovedNotificationDef,
  EnrollmentDeclinedNotificationDef,
  EnrollmentRequestScreenDef,
  EnrollmentRequestsScreenDef,
  GroupJoinApprovedNotificationDef,
  GroupJoinDeclinedNotificationDef,
  GroupJoinRequestLingeredNotificationDef,
  GroupJoinRequestReceivedNotificationDef,
  GroupOutsiderExcludedNotificationDef,
  GroupOutsidersScreenDef,
  KeepTermScreenDef,
  LapseRecordedNotificationDef,
  LapseReportedNotificationDef,
  LapseWarningNotificationDef,
  LessonCardScreenDef,
  MentorStreamsScreenDef,
  ModuleCardScreenDef,
  ModuleWishScreenDef,
  MyTasksScreenDef,
  NewCaseNotificationDef,
  OpenSchoolUiSetDef,
  OwnReviewWordNotificationDef,
  PauseReportedNotificationDef,
  PauseTermScreenDef,
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  ProfileReviewsScreenDef,
  ProfileScreenDef,
  ProgramLessonScreenDef,
  ProgramProjectScreenDef,
  ProgramStepScreenDef,
  ProjectCardScreenDef,
  QuestionnaireContinueNotificationDef,
  QuestionnaireScreenDef,
  RequestQuestionnaireScreenDef,
  ReturnDeclinedNotificationDef,
  ReturnRequestConfirmScreenDef,
  ReturnRequestScreenDef,
  ReturnRequestSentScreenDef,
  ReviewGuideScreenDef,
  ReviewHistoryScreenDef,
  ReviewOwnWordScreenDef,
  ReviewRevisedNotificationDef,
  ReviewRevisionScreenDef,
  ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewsToldNotificationDef,
  ReviewTakeBackScreenDef,
  ReviewWordsScreenDef,
  RoundLastDayNotificationDef,
  RoundMissedNotificationDef,
  SchoolCommunityScreenDef,
  SchoolHubScreenDef,
  SchoolInfoScreenDef,
  SchoolReviewsScreenDef,
  ScopeReviewsScreenDef,
  SessionReminderNotificationDef,
  SessionTimedOutNotificationDef,
  StageCardScreenDef,
  StepDoneScreenDef,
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
  StreamInviteScreenDef,
  StreamLaunchedNotificationDef,
  StreamLeftScreenDef,
  StreamModulePickScreenDef,
  StreamNextChosenScreenDef,
  StreamNextScreenDef,
  StreamProgramScreenDef,
  StreamTopicFinishedNotificationDef,
  StreamTopicWelcomeNotificationDef,
  StreamWeekSummaryNotificationDef,
  StudentActionCancelledNotificationDef,
  StudentCardScreenDef,
  StudentEnrolledNotificationDef,
  StudentGroupLeftNotificationDef,
  StudentGroupSetupNotificationDef,
  StudentHistoryScreenDef,
  StudentKeptNotificationDef,
  StudentLapsedNotificationDef,
  StudentLeftNotificationDef,
  StudentOutcomeScreenDef,
  StudentReinstatedNotificationDef,
  StudyHubScreenDef,
  StudyOutcomeChangedNotificationDef,
  StudyOutcomeNotificationDef,
  StudyProgressScreenDef,
  StudyStepScreenDef,
  TasksReminderNotificationDef,
  TimeZoneScreenDef,
  TopicGroupExcludedNotificationDef,
  TopicGroupExcludedOnChoiceNotificationDef,
  TopicRemovalSoonNotificationDef,
  WaitNoticedNotificationDef,
  WeekSummaryNotificationDef,
  WishConfirmedNotificationDef,
  WishInvitedNotificationDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  type AnyNotificationDef,
  type AnyScreenDef,
  type RenderContext,
  ScreenPreview,
} from 'dmg-ui';
import { ScreenComposer, type ViewMessage } from 'dmg-ui/chat-ui';
import { ExamplePreview } from 'dmg-ui/testing';
import { TELEGRAM_CAPABILITIES } from 'dmg-ui/tg-bot';
import { TelegramSnapshotRenderer } from '../../tests/helpers/telegram-snapshot-renderer';
import { OpenSchoolBotUiAppDef } from './open-school-bot.ui-app';
import { OpenSchoolBotCodes } from './open-school-bot-codes';
import { OpenSchoolBotViews } from './open-school-bot-views';

// Снимки примеров экранов набора через представления беседы (D-80): текст и
// подписи вариантов в возможностях Telegram. Текстом владеет снимок; точечные
// проверки — только то, чего снимок текста не различает, без слов экрана:
// ссылки и жирные заголовки; «Назад» — автокнопка беседы при непустом пути
// (D-UI-108); имена вариантов и ряды кнопок (снимок печатает только подписи);
// порядок строк и отметки ✅ — по данным примера; число сообщений, предел 4096
// и усечение цитаты; индикатор «· i/N» и строка повода — по данным; тексты
// уведомлений отзывов — сравнением исходов; дата начала — по зоне школы на
// границе суток; отказы беседы — текст представления, а не домена.

const context: RenderContext = {
  locale: 'ru-RU',
  timeZone: TEST_SCHOOL.timeZone,
  delegate: false,
  readOnly: false,
};

const codes = () => OpenSchoolBotCodes.ofSet(TEST_SCHOOL);

/** Субъект с ролями школы: «Мои потоки» показывают «➕ Создать поток» по `isSchoolMentor()`. */
const subjectWith = (roles: { mentor?: boolean; moderator?: boolean }) => ({
  uuid: '00000000-0000-4000-8000-0000000a0002',
  isSchoolMentor: () => roles.mentor === true,
  isSchoolOrganizer: () => false,
  isModerator: () => roles.moderator === true,
});

const preview = (subject?: ReturnType<typeof subjectWith>) =>
  new ExamplePreview({
    set: OpenSchoolUiSetDef,
    codes: codes(),
    renderer: new TelegramSnapshotRenderer(OpenSchoolBotViews.ofSet()),
    context: { ...context, ...(subject === undefined ? {} : { subject }) },
  });

/** Вид примера без `load` и портов. */
const viewOf = (def: AnyScreenDef, example: string) =>
  new ScreenPreview({ set: OpenSchoolUiSetDef, codes: codes() }).screen(
    def,
    example,
    context,
  );

/**
 * Сообщения показа примера; по умолчанию путь беседы не пуст и «Назад»
 * предложен, `withBack: false` — путь пуст (вход по ссылке).
 */
const composed = async (
  def: AnyScreenDef,
  example: string,
  withBack = true,
): Promise<readonly ViewMessage[]> =>
  new ScreenComposer(OpenSchoolBotViews.ofSet(), TELEGRAM_CAPABILITIES).compose(
    await viewOf(def, example),
    withBack,
  ).messages;

const optionsOf = (messages: readonly ViewMessage[]) =>
  messages.flatMap((message) => message.options);

const lineTextOf = (message: ViewMessage | undefined) =>
  message?.text.map((fragment) => fragment.text).join('') ?? '';

const namesOf = (messages: readonly ViewMessage[]) =>
  optionsOf(messages).flatMap((option) =>
    'name' in option ? [option.name] : [],
  );

const STEP_DONE_EXAMPLES = [
  'lessonInSession',
  'projectInSession',
  'lessonNoSession',
  'programClosed',
  'missing',
  'stale',
] as const;

const SCREEN_CASES: readonly [AnyScreenDef, string][] = [
  [SchoolHubScreenDef, 'full'],
  [SchoolHubScreenDef, 'noMentors'],
  [SchoolCommunityScreenDef, 'full'],
  [AboutAgentScreenDef, 'full'],
  [SchoolInfoScreenDef, 'withSite'],
  [SchoolInfoScreenDef, 'noSite'],
  [CourseWishScreenDef, 'none'],
  [CourseWishScreenDef, 'expressed'],
  [CourseWishScreenDef, 'pending'],
  [CourseWishScreenDef, 'pendingReady'],
  [CourseWishScreenDef, 'confirmed'],
  [ModuleWishScreenDef, 'none'],
  [ModuleWishScreenDef, 'expressed'],
  [CourseCardScreenDef, 'empty'],
  [CourseCardScreenDef, 'noStages'],
  [CourseCardScreenDef, 'oneStage'],
  [CourseCardScreenDef, 'stages'],
  [CourseCardScreenDef, 'withWish'],
  [CourseCardScreenDef, 'outsideList'],
  [StageCardScreenDef, 'stage'],
  [StageCardScreenDef, 'missing'],
  [ModuleCardScreenDef, 'inStage'],
  [ModuleCardScreenDef, 'noStages'],
  [ModuleCardScreenDef, 'missing'],
  [ProjectCardScreenDef, 'project'],
  [ProjectCardScreenDef, 'missing'],
  [LessonCardScreenDef, 'lesson'],
  [LessonCardScreenDef, 'withDraftStep'],
  [LessonCardScreenDef, 'decorated'],
  [LessonCardScreenDef, 'missing'],
  [StreamInviteScreenDef, 'course'],
  [StreamInviteScreenDef, 'module'],
  [StreamInviteScreenDef, 'noMentor'],
  [StreamInviteScreenDef, 'running'],
  [StreamInviteScreenDef, 'closed'],
  [StreamInviteScreenDef, 'temporary'],
  [StreamCatalogScreenDef, 'actual'],
  [StreamCatalogScreenDef, 'empty'],
  [StreamCatalogScreenDef, 'emptyHidden'],
  [StreamCatalogScreenDef, 'allShown'],
  [StreamCardScreenDef, 'viewer'],
  [StreamCardScreenDef, 'enrolled'],
  [StreamCardScreenDef, 'graduate'],
  [StreamCardScreenDef, 'otherStream'],
  [StreamCardScreenDef, 'mentor'],
  [StreamCardScreenDef, 'organizer'],
  [StreamCardScreenDef, 'started'],
  [StreamCardScreenDef, 'completeBlocked'],
  [StreamCardScreenDef, 'reviewsAwaited'],
  [StreamCardScreenDef, 'reviewsSilent'],
  [StreamCardScreenDef, 'mentorRequests'],
  [StreamCardScreenDef, 'longDescription'],
  [StreamCardScreenDef, 'noNick'],
  [StreamCardScreenDef, 'temporary'],
  [StreamCardScreenDef, 'left'],
  [StreamCardScreenDef, 'lapsed'],
  [StreamCardScreenDef, 'leftNoProgress'],
  [StreamCardScreenDef, 'returnPending'],
  [StreamCardScreenDef, 'returnDeclined'],
  [StreamCardScreenDef, 'leftClosed'],
  [StreamCardScreenDef, 'leftEnrolling'],
  [ReturnRequestConfirmScreenDef, 'confirm'],
  [ReturnRequestConfirmScreenDef, 'pending'],
  [ReturnRequestConfirmScreenDef, 'closed'],
  [ReturnRequestConfirmScreenDef, 'studying'],
  [ReturnRequestSentScreenDef, 'sent'],
  [ReturnRequestSentScreenDef, 'sentSilent'],
  [StreamEditScreenDef, 'enrolling'],
  [StreamEditScreenDef, 'started'],
  [StreamEditScreenDef, 'completed'],
  [StreamIdleTermScreenDef, 'running'],
  [StreamIdleTermScreenDef, 'enrolling'],
  [StreamIdleTermScreenDef, 'completed'],
  [StreamModulePickScreenDef, 'modules'],
  [StreamModulePickScreenDef, 'empty'],
  [StreamCreateScreenDef, 'full'],
  [StreamCreateScreenDef, 'bare'],
  [StreamEnrollScreenDef, 'openKey'],
  [StreamEnrollScreenDef, 'openJoin'],
  [StreamEnrollScreenDef, 'wrongOnce'],
  [StreamEnrollScreenDef, 'wrongTwice'],
  [StreamEnrollScreenDef, 'exhausted'],
  [StreamEnrollScreenDef, 'withMentor'],
  [StreamEnrollScreenDef, 'withMentorNoNick'],
  [StreamEnrollScreenDef, 'temporary'],
  [StreamEnrollScreenDef, 'runningKey'],
  [StreamEnrollScreenDef, 'runningJoin'],
  [StreamEnrollScreenDef, 'requested'],
  [StreamEnrollScreenDef, 'declined'],
  [StreamEnrollScreenDef, 'declinedLong'],
  [StreamEnrollScreenDef, 'declinedMarkdown'],
  [StreamEnrollScreenDef, 'left'],
  [StreamEnrollScreenDef, 'finished'],
  [StreamEnrollScreenDef, 'closed'],
  [StreamEnrollScreenDef, 'liveEnrollment'],
  [StreamEnrollScreenDef, 'enrolledHere'],
  [StreamEnrolledScreenDef, 'withGroup'],
  [StreamEnrolledScreenDef, 'withoutGroup'],
  [StreamEnrolledScreenDef, 'accepted'],
  [StreamEnrolledScreenDef, 'requested'],
  [StreamEnrolledScreenDef, 'notEnrolled'],
  [StreamEnrolledScreenDef, 'groupSilent'],
  [StreamLeftScreenDef, 'left'],
  [StreamLeftScreenDef, 'leftWithBasis'],
  [StreamLeftScreenDef, 'leftEnrolling'],
  [StreamLeftScreenDef, 'leftSilent'],
  [StreamNextScreenDef, 'advanced'],
  [StreamNextScreenDef, 'advancedChosen'],
  [StreamNextScreenDef, 'notAdvanced'],
  [StreamNextScreenDef, 'unfinished'],
  [StreamNextScreenDef, 'studying'],
  [StreamNextScreenDef, 'abandoned'],
  [StreamNextScreenDef, 'notEnrolled'],
  [StreamNextScreenDef, 'lastModule'],
  [StreamNextChosenScreenDef, 'next'],
  [StreamNextChosenScreenDef, 'lastModule'],
  [StreamNextChosenScreenDef, 'repeat'],
  [StreamNextChosenScreenDef, 'undecided'],
  [StreamNextChosenScreenDef, 'noChoice'],
  [StreamDetailsScreenDef, 'filled'],
  [StreamDetailsScreenDef, 'empty'],
  [StreamProgramScreenDef, 'mentor'],
  [StreamProgramScreenDef, 'student'],
  [StreamProgramScreenDef, 'guest'],
  [StreamProgramScreenDef, 'empty'],
  [StreamProgramScreenDef, 'longTitles'],
  [ProgramProjectScreenDef, 'mentor'],
  [ProgramProjectScreenDef, 'student'],
  [ProgramProjectScreenDef, 'missing'],
  [ProgramLessonScreenDef, 'mentor'],
  [ProgramLessonScreenDef, 'student'],
  [ProgramLessonScreenDef, 'guest'],
  [ProgramStepScreenDef, 'mentor'],
  [ProgramStepScreenDef, 'student'],
  [ProgramStepScreenDef, 'completed'],
  [ProgramStepScreenDef, 'finished'],
  [ProgramStepScreenDef, 'closed'],
  [ProgramStepScreenDef, 'stopped'],
  [ProgramStepScreenDef, 'code'],
  [ProgramStepScreenDef, 'file'],
  [ProgramStepScreenDef, 'emptyBody'],
  [ProgramStepScreenDef, 'longText'],
  [ProgramStepScreenDef, 'longCode'],
  [ProgramStepScreenDef, 'longLines'],
  [ProgramStepScreenDef, 'missing'],
  [StudyStepScreenDef, 'inSession'],
  [StudyStepScreenDef, 'noSession'],
  [StudyStepScreenDef, 'pausedNoSession'],
  [StudyStepScreenDef, 'notCurrent'],
  [StudyStepScreenDef, 'finished'],
  [StudyStepScreenDef, 'missing'],
  [StudyStepScreenDef, 'afterSwitch'],
  [StudyHubScreenDef, 'sessionNone'],
  [StudyHubScreenDef, 'sessionOpen'],
  [StudyHubScreenDef, 'sessionTimedOut'],
  [StudyHubScreenDef, 'sessionLast'],
  [StudyHubScreenDef, 'sessionReconstructed'],
  [StudyHubScreenDef, 'paused'],
  [StudyHubScreenDef, 'noPauseLeft'],
  [StudyHubScreenDef, 'pauseStudied'],
  [PauseTermScreenDef, 'open'],
  [PauseTermScreenDef, 'short'],
  [PauseTermScreenDef, 'over'],
  [PauseTermScreenDef, 'extend'],
  [PauseTermScreenDef, 'noLeft'],
  [PauseTermScreenDef, 'session'],
  [PauseTermScreenDef, 'awaitsOutcome'],
  [PauseTermScreenDef, 'notStarted'],
  [PauseTermScreenDef, 'notStudying'],
  [PauseTermScreenDef, 'dayAfter'],
  [PauseTermScreenDef, 'studied'],
  [PauseTermScreenDef, 'idleDays'],
  [PauseTermScreenDef, 'afterPause'],
  [PauseTermScreenDef, 'warned'],
  [PauseTermScreenDef, 'afterPauseWarned'],
  [PauseTermScreenDef, 'extendQuiet'],
  [PauseTermScreenDef, 'openMay'],
  [StudyHubScreenDef, 'waiting'],
  [StudyHubScreenDef, 'programDone'],
  [StudyHubScreenDef, 'advanced'],
  [StudyHubScreenDef, 'notAdvanced'],
  [StudyHubScreenDef, 'unfinished'],
  [StudyHubScreenDef, 'streamEnded'],
  [StudyHubScreenDef, 'left'],
  [StudyHubScreenDef, 'leftStopped'],
  [StudyHubScreenDef, 'requested'],
  [StudyHubScreenDef, 'leftAsking'],
  [StudyHubScreenDef, 'all'],
  [StudyHubScreenDef, 'twoLive'],
  [StudyHubScreenDef, 'empty'],
  [StudyHubScreenDef, 'withReviews'],
  [StudyHubScreenDef, 'reviewsSilent'],
  [StudyProgressScreenDef, 'full'],
  [StudyProgressScreenDef, 'noCurrent'],
  [StudyProgressScreenDef, 'noTime'],
  [StudyProgressScreenDef, 'withSessions'],
  [StudyProgressScreenDef, 'noClosed'],
  [StudyProgressScreenDef, 'noSessions'],
  [StudyProgressScreenDef, 'paused'],
  [StudyProgressScreenDef, 'guestStudying'],
  [StudyProgressScreenDef, 'guestProgramDone'],
  [StudyProgressScreenDef, 'guestLeft'],
  [StudyProgressScreenDef, 'mentorStudying'],
  [StudyProgressScreenDef, 'mentorProgramDone'],
  [StudyProgressScreenDef, 'mentorOutcome'],
  [StudyProgressScreenDef, 'mentorLeft'],
  [MyTasksScreenDef, 'case'],
  [MyTasksScreenDef, 'noNick'],
  [MyTasksScreenDef, 'noProfile'],
  [MyTasksScreenDef, 'closedChat'],
  [MyTasksScreenDef, 'today'],
  [MyTasksScreenDef, 'self'],
  [MyTasksScreenDef, 'disabledVariant'],
  [MyTasksScreenDef, 'other'],
  [MyTasksScreenDef, 'empty'],
  [MyTasksScreenDef, 'long'],
  [EnrollmentRequestsScreenDef, 'page1'],
  [EnrollmentRequestsScreenDef, 'last'],
  [EnrollmentRequestsScreenDef, 'single'],
  [EnrollmentRequestsScreenDef, 'noName'],
  [EnrollmentRequestsScreenDef, 'longest'],
  [EnrollmentRequestsScreenDef, 'empty'],
  [EnrollmentRequestsScreenDef, 'withReturn'],
  [ReturnRequestScreenDef, 'pending'],
  [ReturnRequestScreenDef, 'again'],
  [ReturnRequestScreenDef, 'bare'],
  [ReturnRequestScreenDef, 'decided'],
  [EnrollmentRequestScreenDef, 'pending'],
  [EnrollmentRequestScreenDef, 'noProfile'],
  [EnrollmentRequestScreenDef, 'decided'],
  [EnrollmentRequestScreenDef, 'long'],
  [EnrollmentRequestScreenDef, 'noNick'],
  [EnrollmentRequestScreenDef, 'temporary'],
  [GroupOutsidersScreenDef, 'list'],
  [GroupOutsidersScreenDef, 'closedChat'],
  [GroupOutsidersScreenDef, 'empty'],
  [GroupOutsidersScreenDef, 'long'],
  [RequestQuestionnaireScreenDef, 'shown'],
  [RequestQuestionnaireScreenDef, 'long'],
  [RequestQuestionnaireScreenDef, 'erased'],
  [RequestQuestionnaireScreenDef, 'none'],
  [KeepTermScreenDef, 'open'],
  [KeepTermScreenDef, 'afterWarning'],
  [KeepTermScreenDef, 'noPauseLeft'],
  [KeepTermScreenDef, 'resumed'],
  [KeepTermScreenDef, 'left'],
  [KeepTermScreenDef, 'awaitsOutcome'],
  [KeepTermScreenDef, 'kept'],
  [KeepTermScreenDef, 'paused'],
  [AlumniReviewScreenDef, 'list'],
  [AlumniReviewScreenDef, 'selected'],
  [AlumniReviewScreenDef, 'empty'],
  [AlumniReviewScreenDef, 'full'],
  [AlumniReviewScreenDef, 'long'],
  [QuestionnaireScreenDef, 'intro'],
  [QuestionnaireScreenDef, 'single'],
  [QuestionnaireScreenDef, 'multiple'],
  [QuestionnaireScreenDef, 'multipleMarked'],
  [QuestionnaireScreenDef, 'other'],
  [QuestionnaireScreenDef, 'otherMultiple'],
  [QuestionnaireScreenDef, 'clarify'],
  [QuestionnaireScreenDef, 'returned'],
  [QuestionnaireScreenDef, 'returnedMultiple'],
  [QuestionnaireScreenDef, 'text'],
  [QuestionnaireScreenDef, 'ready'],
  [QuestionnaireScreenDef, 'completed'],
  [QuestionnaireScreenDef, 'abandoned'],
  [QuestionnaireScreenDef, 'longQuestion'],
  [ProfileScreenDef, 'own'],
  [ProfileScreenDef, 'ownTemporary'],
  [ProfileScreenDef, 'other'],
  [ProfileScreenDef, 'otherNoNick'],
  [ProfileScreenDef, 'newcomer'],
  [ProfileScreenDef, 'everything'],
  [ProfileScreenDef, 'streamsSilent'],
  [TimeZoneScreenDef, 'unset'],
  [TimeZoneScreenDef, 'set'],
  [TimeZoneScreenDef, 'custom'],
  [TimeZoneScreenDef, 'list'],
  [ProfileMentoringScreenDef, 'first'],
  [ProfileMentoringScreenDef, 'managed'],
  [ProfileMentoringScreenDef, 'finished'],
  [ProfileMentoringScreenDef, 'single'],
  [ProfileMentoringScreenDef, 'empty'],
  [ProfileMentoringScreenDef, 'reviewsSilent'],
  [ProfileMentoringScreenDef, 'manyStreams'],
  [ProfileAuthoringScreenDef, 'course'],
  [ProfileAuthoringScreenDef, 'single'],
  [ProfileAuthoringScreenDef, 'noUsage'],
  [ProfileAuthoringScreenDef, 'streamsSilent'],
];

const NOTIFICATION_CASES: readonly [AnyNotificationDef, string][] = [
  [WishInvitedNotificationDef, 'course'],
  [WishInvitedNotificationDef, 'module'],
  [WishConfirmedNotificationDef, 'sample'],
  [WishConfirmedNotificationDef, 'noName'],
  [SessionReminderNotificationDef, 'at20'],
  [SessionReminderNotificationDef, 'at10'],
  [WaitNoticedNotificationDef, 'enrollmentFirst'],
  [WaitNoticedNotificationDef, 'returnFirst'],
  [WaitNoticedNotificationDef, 'outcomeFirst'],
  [WaitNoticedNotificationDef, 'enrollmentAgain'],
  [WaitNoticedNotificationDef, 'returnAgain'],
  [WaitNoticedNotificationDef, 'outcomeAgain'],
  [WaitNoticedNotificationDef, 'long'],
  [WaitNoticedNotificationDef, 'noTitle'],
  [SessionTimedOutNotificationDef, 'default'],
  [StudentLeftNotificationDef, 'left'],
  [StudentLeftNotificationDef, 'noName'],
  [StudentGroupSetupNotificationDef, 'history'],
  [StudentGroupSetupNotificationDef, 'both'],
  [GroupJoinRequestReceivedNotificationDef, 'received'],
  [GroupJoinRequestLingeredNotificationDef, 'lingered'],
  [GroupJoinDeclinedNotificationDef, 'withNote'],
  [GroupJoinDeclinedNotificationDef, 'noNote'],
  [GroupJoinDeclinedNotificationDef, 'long'],
  [GroupJoinDeclinedNotificationDef, 'markdown'],
  [GroupJoinApprovedNotificationDef, 'withLink'],
  [GroupJoinApprovedNotificationDef, 'noLink'],
  [GroupOutsiderExcludedNotificationDef, 'withNote'],
  [GroupOutsiderExcludedNotificationDef, 'noNote'],
  [GroupOutsiderExcludedNotificationDef, 'noLink'],
  [GroupOutsiderExcludedNotificationDef, 'long'],
  [GroupOutsiderExcludedNotificationDef, 'markdown'],
  [AlumniGroupExcludedNotificationDef, 'withLink'],
  [AlumniGroupExcludedNotificationDef, 'noDate'],
  [AlumniGroupExcludedNotificationDef, 'noLink'],
  [AlumniGroupExcludedNotificationDef, 'long'],
  [AlumniGroupExcludedNotificationDef, 'markdown'],
  [TopicGroupExcludedNotificationDef, 'removed'],
  [TopicGroupExcludedNotificationDef, 'long'],
  [TopicGroupExcludedNotificationDef, 'markdown'],
  [TopicGroupExcludedOnChoiceNotificationDef, 'removed'],
  [TopicGroupExcludedOnChoiceNotificationDef, 'long'],
  [TopicGroupExcludedOnChoiceNotificationDef, 'markdown'],
  [StudentEnrolledNotificationDef, 'enrolled'],
  [StudentEnrolledNotificationDef, 'noName'],
  [StudentEnrolledNotificationDef, 'long'],
  [StudentEnrolledNotificationDef, 'markdown'],
  [EnrollmentApprovedNotificationDef, 'approved'],
  [EnrollmentApprovedNotificationDef, 'noLink'],
  [EnrollmentApprovedNotificationDef, 'long'],
  [EnrollmentApprovedNotificationDef, 'markdown'],
  [EnrollmentApprovedNotificationDef, 'noTitle'],
  [EnrollmentDeclinedNotificationDef, 'declined'],
  [EnrollmentDeclinedNotificationDef, 'long'],
  [EnrollmentDeclinedNotificationDef, 'markdown'],
  [EnrollmentDeclinedNotificationDef, 'noTitle'],
  [StudentActionCancelledNotificationDef, 'enroll'],
  [StudentActionCancelledNotificationDef, 'approve'],
  [StudentActionCancelledNotificationDef, 'reinstate'],
  [StudentActionCancelledNotificationDef, 'drop'],
  [StudentActionCancelledNotificationDef, 'outcome'],
  [StudentActionCancelledNotificationDef, 'markdown'],
  [StreamActionCancelledNotificationDef, 'create'],
  [StreamActionCancelledNotificationDef, 'activate'],
  [StreamActionCancelledNotificationDef, 'complete'],
  [StudentReinstatedNotificationDef, 'reinstated'],
  [StudentReinstatedNotificationDef, 'noLink'],
  [StudentReinstatedNotificationDef, 'noProgress'],
  [StudentReinstatedNotificationDef, 'long'],
  [StudentReinstatedNotificationDef, 'markdown'],
  [StudentReinstatedNotificationDef, 'noTitle'],
  [StudentReinstatedNotificationDef, 'onRequest'],
  [ReturnDeclinedNotificationDef, 'declined'],
  [ReturnDeclinedNotificationDef, 'long'],
  [ReturnDeclinedNotificationDef, 'markdown'],
  [ReturnDeclinedNotificationDef, 'noTitle'],
  [StudentKeptNotificationDef, 'withStep'],
  [StudentKeptNotificationDef, 'afterWarning'],
  [StudentKeptNotificationDef, 'noPauseLeft'],
  [StudentKeptNotificationDef, 'toHub'],
  [StudentKeptNotificationDef, 'long'],
  [LapseWarningNotificationDef, 'withStep'],
  [LapseWarningNotificationDef, 'toHub'],
  [LapseWarningNotificationDef, 'long'],
  [LapseWarningNotificationDef, 'afterPause'],
  [LapseWarningNotificationDef, 'pause'],
  [LapseWarningNotificationDef, 'pauseExtend'],
  [LapseReportedNotificationDef, 'named'],
  [LapseReportedNotificationDef, 'noName'],
  [LapseReportedNotificationDef, 'long'],
  [LapseReportedNotificationDef, 'afterPause'],
  [StudentLapsedNotificationDef, 'lapsed'],
  [StudentLapsedNotificationDef, 'withBasis'],
  [StudentLapsedNotificationDef, 'long'],
  [StudentLapsedNotificationDef, 'afterPause'],
  [LapseRecordedNotificationDef, 'named'],
  [LapseRecordedNotificationDef, 'noDays'],
  [LapseRecordedNotificationDef, 'long'],
  [LapseRecordedNotificationDef, 'afterPause'],
  [PauseReportedNotificationDef, 'paused'],
  [PauseReportedNotificationDef, 'extended'],
  [PauseReportedNotificationDef, 'extendedAdvice'],
  [PauseReportedNotificationDef, 'changed'],
  [PauseReportedNotificationDef, 'secondPause'],
  [PauseReportedNotificationDef, 'again'],
  [PauseReportedNotificationDef, 'record'],
  [PauseReportedNotificationDef, 'warned'],
  [PauseReportedNotificationDef, 'stale'],
  [PauseReportedNotificationDef, 'long'],
  [StudentGroupLeftNotificationDef, 'left'],
  [StudentGroupLeftNotificationDef, 'noName'],
  [StudentGroupLeftNotificationDef, 'long'],
  [StudentGroupLeftNotificationDef, 'markdown'],
  [AlumniReviewDueNotificationDef, 'review'],
  [AlumniReviewDueNotificationDef, 'one'],
  [AlumniReviewDueNotificationDef, 'many'],
  [StreamTopicFinishedNotificationDef, 'finished'],
  [StreamTopicFinishedNotificationDef, 'long'],
  [StreamTopicFinishedNotificationDef, 'markdown'],
  [StreamTopicWelcomeNotificationDef, 'welcome'],
  [StreamTopicWelcomeNotificationDef, 'noVenue'],
  [StreamTopicWelcomeNotificationDef, 'long'],
  [StreamTopicWelcomeNotificationDef, 'markdown'],
  [StreamCompletedNotificationDef, 'withTopic'],
  [StreamCompletedNotificationDef, 'noTopic'],
  [StreamCompletedNotificationDef, 'long'],
  [StreamCompletedNotificationDef, 'markdown'],
  [StreamLaunchedNotificationDef, 'launched'],
  [StreamLaunchedNotificationDef, 'long'],
  [StreamLaunchedNotificationDef, 'markdown'],
  [TopicRemovalSoonNotificationDef, 'advanced'],
  [TopicRemovalSoonNotificationDef, 'notAdvanced'],
  [TopicRemovalSoonNotificationDef, 'noDay'],
  [TopicRemovalSoonNotificationDef, 'long'],
  [TopicRemovalSoonNotificationDef, 'markdown'],
  [StudyOutcomeNotificationDef, 'advanced'],
  [StudyOutcomeNotificationDef, 'advancedLastModule'],
  [StudyOutcomeNotificationDef, 'notAdvanced'],
  [StudyOutcomeNotificationDef, 'unfinished'],
  [StudyOutcomeNotificationDef, 'long'],
  [StudyOutcomeNotificationDef, 'markdown'],
  [StudyOutcomeNotificationDef, 'noTitle'],
  [StudyOutcomeNotificationDef, 'noTitleLastModule'],
  [QuestionnaireContinueNotificationDef, 'course'],
  [QuestionnaireContinueNotificationDef, 'ready'],
  [QuestionnaireContinueNotificationDef, 'noCourse'],
  [NewCaseNotificationDef, 'notice'],
  [NewCaseNotificationDef, 'titleOnly'],
  [NewCaseNotificationDef, 'noCase'],
  [NewCaseNotificationDef, 'silent'],
  [NewCaseNotificationDef, 'long'],
  [NewCaseNotificationDef, 'markdown'],
  [TasksReminderNotificationDef, 'several'],
  [TasksReminderNotificationDef, 'one'],
  [TasksReminderNotificationDef, 'many'],
  [TasksReminderNotificationDef, 'noSince'],
  [TasksReminderNotificationDef, 'silent'],
  [TasksReminderNotificationDef, 'oneSilent'],
  [TasksReminderNotificationDef, 'long'],
  [TasksReminderNotificationDef, 'markdown'],
  [DaySummaryNotificationDef, 'default'],
  [DaySummaryNotificationDef, 'noSteps'],
  [DaySummaryNotificationDef, 'project'],
  [StreamDaySummaryNotificationDef, 'default'],
  [StreamDaySummaryNotificationDef, 'empty'],
  [StreamDaySummaryNotificationDef, 'many'],
  [StreamDaySummaryNotificationDef, 'long'],
  [WeekSummaryNotificationDef, 'default'],
  [WeekSummaryNotificationDef, 'programDone'],
  [StreamWeekSummaryNotificationDef, 'default'],
  [StreamWeekSummaryNotificationDef, 'many'],
  [StreamWeekSummaryNotificationDef, 'long'],
];

/** Отзывы: письмо, чтение и их сообщения. */
const REVIEW_CASES: readonly [AnyScreenDef, readonly string[]][] = [
  [ReviewRoundsScreenDef, ['empty', 'student', 'mixed', 'paged']],
  [
    ReviewRoundScreenDef,
    [
      'student',
      'written',
      'sent',
      'opened',
      'takenBack',
      'left',
      'leftStopped',
      'mentor',
      'mentorWritten',
      'mentorSent',
      'unnamed',
      'closed',
      'returned',
      'missing',
    ],
  ],
  [
    ReviewWordsScreenDef,
    [
      'toPeer',
      'toMentor',
      'toMentorLeft',
      'mentorToStudent',
      'rewrite',
      'untitled',
      'sent',
      'opened',
      'closed',
      'returned',
      'missing',
      'noRecipient',
    ],
  ],
  [ReviewGuideScreenDef, ['default']],
  [
    ReviewRevisionScreenDef,
    ['revise', 'waiting', 'again', 'first', 'notSent', 'missing'],
  ],
  [
    ReviewTakeBackScreenDef,
    ['ask', 'unnamed', 'nothing', 'notSent', 'missing'],
  ],
  [
    ReviewHistoryScreenDef,
    [
      ...['revised', 'erased', 'ownWord', 'whole', 'none', 'open'],
      ...['missing', 'longest'],
    ],
  ],
  [
    ReviewOwnWordScreenDef,
    ['first', 'said', 'longest', 'early', 'nothing', 'missing'],
  ],
  [
    ScopeReviewsScreenDef,
    [
      'empty',
      'toMentor',
      'toClassmate',
      'toLeftStudent',
      'revised',
      'takenBack',
      'unknownNames',
    ],
  ],
  [ProfileReviewsScreenDef, ['single', 'middle', 'empty', 'revised']],
  [
    SchoolReviewsScreenDef,
    ['empty', 'single', 'middle', 'onlyLatest', 'unknownNames', 'revised'],
  ],
];

const REVIEW_NOTICE_CASES: readonly [AnyNotificationDef, readonly string[]][] =
  [
    [ReviewsToldNotificationDef, ['several', 'one', 'unread', 'long']],
    [RoundLastDayNotificationDef, ['notWritten', 'notSent', 'noTitle', 'long']],
    [RoundMissedNotificationDef, ['notWritten', 'notSent', 'unread', 'long']],
    [ReviewRevisedNotificationDef, ['mentor', 'first', 'unread', 'long']],
    [OwnReviewWordNotificationDef, ['student', 'unread', 'long']],
  ];

const STUDENTS_CASES: readonly [AnyScreenDef, readonly string[]][] = [
  [
    StudentCardScreenDef,
    [
      'byStreamStudying',
      'byStreamStudyingGuest',
      'byStreamPaused',
      'byStreamIdleSince',
      'byStreamAwaiting',
      'byStreamOutcome',
      'byStreamLeft',
      'byStreamLeftClosed',
      'byStreamSingle',
      'byStreamNoName',
      'byStreamLongest',
      'byStreamWaiting',
      'byStreamAllLeft',
      'byStreamTemporary',
      'byStreamEmpty',
      'byPerson',
      'byPersonFinished',
      'byPersonLeft',
      'byPersonLeftPauses',
      'withReviews',
      'reviewsSilent',
    ],
  ],
  [
    StreamCompareScreenDef,
    [
      'standing',
      'progress',
      'activity',
      'paged',
      'leftShown',
      'longest',
      'allLeft',
      'empty',
    ],
  ],
];

const MENTORING_CASES: readonly [AnyScreenDef, readonly string[]][] = [
  [
    MentorStreamsScreenDef,
    ['live', 'completed', 'all', 'empty', 'withReviews', 'reviewsSilent'],
  ],
  [
    StudentOutcomeScreenDef,
    [
      'studying',
      'completed',
      'enrolled',
      'left',
      'stopped',
      'leftUnknown',
      'noName',
      'viewer',
    ],
  ],
  [
    StudentHistoryScreenDef,
    [
      'full',
      'paged',
      'removed',
      'noName',
      'empty',
      'day',
      'longDay',
      'week',
      'temporary',
    ],
  ],
];

const OUTCOME_CHANGED_EXAMPLES = [
  'advanced',
  'notAdvanced',
  'unfinished',
  'long',
  'markdown',
  'noTitle',
] as const;

describe('снимки примеров экранов набора', () => {
  for (const [def, example] of SCREEN_CASES) {
    test(`${def.name} ${example}`, async () => {
      expect(await preview().screen(def, example)).toMatchSnapshot();
    });
  }
  for (const example of STEP_DONE_EXAMPLES) {
    test(`stepDone ${example}`, async () => {
      expect(
        await preview().screen(StepDoneScreenDef, example),
      ).toMatchSnapshot();
    });
  }
});

describe('снимки примеров уведомлений набора', () => {
  for (const [def, example] of NOTIFICATION_CASES) {
    test(`${def.name} ${example}`, async () => {
      expect(await preview().notification(def, example)).toMatchSnapshot();
    });
  }
});

describe('снимки примеров студентов потока', () => {
  for (const [def, examples] of STUDENTS_CASES) {
    for (const example of examples) {
      test(`${def.name} ${example}`, async () => {
        expect(await preview().screen(def, example)).toMatchSnapshot();
      });
    }
  }
});

describe('снимки примеров отзывов', () => {
  for (const [def, examples] of REVIEW_CASES) {
    for (const example of examples) {
      test(`${def.name} ${example}`, async () => {
        expect(await preview().screen(def, example)).toMatchSnapshot();
      });
    }
  }
  for (const [def, examples] of REVIEW_NOTICE_CASES) {
    for (const example of examples) {
      test(`${def.name} ${example}`, async () => {
        expect(await preview().notification(def, example)).toMatchSnapshot();
      });
    }
  }
});

describe('снимки примеров «Мои потоки», «Итог» и «История шагов»', () => {
  // «Мои потоки» снимаются ментором школы: у него «➕ Создать поток» видна.
  const mentor = subjectWith({ mentor: true });
  for (const [def, examples] of MENTORING_CASES) {
    for (const example of examples) {
      test(`${def.name} ${example}`, async () => {
        expect(await preview(mentor).screen(def, example)).toMatchSnapshot();
      });
    }
  }
});

describe('снимки примеров уведомления «итог изменён»', () => {
  for (const example of OUTCOME_CHANGED_EXAMPLES) {
    test(`studyOutcomeChanged ${example}`, async () => {
      expect(
        await preview().notification(
          StudyOutcomeChangedNotificationDef,
          example,
        ),
      ).toMatchSnapshot();
    });
  }
});

/**
 * Примеры набора без снимка в этом файле — причина у каждого. Новый пример
 * набора нужно либо добавить в таблицы снимков выше, либо записать сюда.
 */
const WITHOUT_SNAPSHOT: Readonly<Record<string, string>> = {
  'homeMenu guest': 'снимок в open-school-bot-home.test.ts',
  'homeMenu student': 'снимок в open-school-bot-home.test.ts',
  'homeMenu anonymous': 'снимок в open-school-bot-home.test.ts',
  'homeMenu nameMissing': 'снимок в open-school-bot-home.test.ts',
  'homeMenu organizer': 'снимок в open-school-bot-home.test.ts',
  'homeMenu tasksUnknown': 'снимок в open-school-bot-home.test.ts',
  'reviewInput rewriteLong':
    'предельный текст на 4096 знаков: точечная проверка «ввод отзыва — цитата перезаписи»',
  'scopeReviews longest':
    'предельный текст на 4096 знаков: точечная проверка «предельный отзыв»',
  'scopeReviews longestOwnWord':
    'предельные отзыв и своё слово: точечная проверка «предельный отзыв со своим словом»',
  'agent invitation':
    'экран пакета dmg-ui: снимок — там, наше место — agent.e2e.test.ts',
  'agent answer':
    'экран пакета dmg-ui: снимок — там, наше место — agent.e2e.test.ts',
  'agent failed':
    'экран пакета dmg-ui: снимок — там, наше место — agent.e2e.test.ts',
  'agent changed':
    'экран пакета dmg-ui: снимок — там, наше место — agent.e2e.test.ts',
};

describe('полнота таблиц снимков', () => {
  test('каждый пример экрана и уведомления набора — в таблице снимков или в списке «без снимка» с причиной', () => {
    const snapshotted = new Set<string>([
      ...[...SCREEN_CASES, ...NOTIFICATION_CASES].map(
        ([def, example]) => `${def.name} ${example}`,
      ),
      ...[
        ...STUDENTS_CASES,
        ...MENTORING_CASES,
        ...REVIEW_CASES,
        ...REVIEW_NOTICE_CASES,
      ].flatMap(([def, examples]) =>
        examples.map((example) => `${def.name} ${example}`),
      ),
      ...STEP_DONE_EXAMPLES.map(
        (example) => `${StepDoneScreenDef.name} ${example}`,
      ),
      ...OUTCOME_CHANGED_EXAMPLES.map(
        (example) => `${StudyOutcomeChangedNotificationDef.name} ${example}`,
      ),
    ]);
    const declared = new Set<string>();
    for (const module of OpenSchoolUiSetDef.modules) {
      for (const def of [...module.screens, ...module.notifications]) {
        for (const example of Object.keys(def.examples)) {
          declared.add(`${def.name} ${example}`);
        }
      }
    }

    const unprotected = [...declared].filter(
      (key) => !snapshotted.has(key) && !(key in WITHOUT_SNAPSHOT),
    );
    const staleExclusions = Object.keys(WITHOUT_SNAPSHOT).filter(
      (key) => !declared.has(key) || snapshotted.has(key),
    );
    const staleSnapshots = [...snapshotted].filter((key) => !declared.has(key));

    expect(unprotected).toEqual([]);
    expect(staleExclusions).toEqual([]);
    expect(staleSnapshots).toEqual([]);
  });

  test('каждое уведомление набора подключено к боту: неподключённое теряется молча', () => {
    const connected = new Set<string>(
      OpenSchoolBotUiAppDef.notifications.map((def) => def.name),
    );
    const missing = OpenSchoolUiSetDef.modules
      .flatMap((module) => module.notifications)
      .map((def) => def.name)
      .filter((name) => !connected.has(name));

    expect(missing).toEqual([]);
  });

  test('у примера уведомления с переходами — `payload`: без него снимок не покажет кнопку перехода', () => {
    const withoutPayload = OpenSchoolUiSetDef.modules.flatMap((module) =>
      module.notifications
        .filter((def) => def.links().length > 0)
        .flatMap((def) =>
          Object.entries(def.examples)
            .filter(([, example]) => example.payload === undefined)
            .map(([example]) => `${def.name} ${example}`),
        ),
    );

    expect(withoutPayload).toEqual([]);
  });
});

describe('группа студентов — примеры и точечные проверки', () => {
  test.each(['exclude', 'keep'])(
    '«Участники без основания», пример «list»: у каждой строки данных свой вариант «%s» с её participantId',
    async (action) => {
      const { outsiders } = (await viewOf(GroupOutsidersScreenDef, 'list'))
        .data as { outsiders: readonly { participantId: string }[] };
      const variants = optionsOf(
        await composed(GroupOutsidersScreenDef, 'list'),
      ).filter((option) => 'name' in option && option.name === action);

      expect(outsiders.length).toBeGreaterThan(1);
      expect(
        variants.map((option) =>
          'value' in option ? option.value : undefined,
        ),
      ).toEqual(outsiders.map((outsider) => outsider.participantId));
    },
  );

  test('«Участники без основания», пример «empty»: вариантов «exclude» нет', async () => {
    expect(
      namesOf(await composed(GroupOutsidersScreenDef, 'empty')),
    ).not.toContain('exclude');
  });
});

describe('профиль — представление', () => {
  test('ник — фрагмент-ссылка на t.me: снимок текста ссылку не различает', async () => {
    const { person } = (await viewOf(ProfileScreenDef, 'other')).data as {
      person: { nick: string };
    };
    const [message] = await composed(ProfileScreenDef, 'other');
    const link = message?.text.find((fragment) => fragment.link !== undefined);

    expect(link?.text).toBe(`@${person.nick}`);
    expect(link?.link).toBe(`https://t.me/${person.nick}`);
  });
});

describe('хаб школы — представление', () => {
  test('заголовок «🏫 {name}» — жирным', async () => {
    const [message] = await composed(SchoolHubScreenDef, 'full');
    const title = message?.text.find((fragment) =>
      fragment.text.includes('🏫 '),
    );

    expect(title?.styles).toContain('bold');
  });
});

describe('хаб школы — вариант «Сообщество»', () => {
  test('вариант «community» есть, ссылки на сообщество в тексте нет', async () => {
    const messages = await composed(SchoolHubScreenDef, 'full');
    const [message] = messages;

    expect(namesOf(messages)).toContain('community');
    expect(message?.text.some((fragment) => fragment.link !== undefined)).toBe(
      false,
    );
  });
});

describe('сообщество школы — представление', () => {
  test('ссылка на группу — фрагмент link на communityUrl примера', async () => {
    const { communityUrl } = (await viewOf(SchoolCommunityScreenDef, 'full'))
      .data as { communityUrl: string };
    const [message] = await composed(SchoolCommunityScreenDef, 'full');
    const link = message?.text.find((fragment) => fragment.link !== undefined);

    expect(link?.link).toBe(communityUrl);
  });
});

describe('экраны школы — «Назад» беседы', () => {
  const cases: readonly [AnyScreenDef, string][] = [
    [SchoolCommunityScreenDef, 'full'],
    [SchoolInfoScreenDef, 'withSite'],
  ];
  for (const [def, example] of cases) {
    test(`${def.name}: путь не пуст — ровно один «Назад»`, async () => {
      const options = optionsOf(await composed(def, example));

      expect(options.filter((option) => option.kind === 'back')).toHaveLength(
        1,
      );
      expect(options.filter((option) => option.label === 'Назад')).toHaveLength(
        1,
      );
    });
  }
});

describe('отзывы о школе — представление', () => {
  test('один отзыв — без индикатора «· i/N»', async () => {
    const text = await preview().screen(SchoolReviewsScreenDef, 'single');

    expect(text).not.toMatch(/· \d+\/\d+/);
  });
});

const labelsOf = (messages: readonly ViewMessage[], kind: string) =>
  optionsOf(messages)
    .filter((option) => option.kind === kind)
    .map((option) => option.label);

describe('ввод отзыва — цитата перезаписи', () => {
  test('предельный текст — одно сообщение до 4096, цитата усечена «…», хвост после цитаты и жирный заголовок на месте', async () => {
    const quoted = async (example: string) => {
      const { review } = (await viewOf(ReviewWordsScreenDef, example)).data as {
        review: { currentText: string };
      };
      const messages = await composed(ReviewWordsScreenDef, example);
      return { review, messages, text: lineTextOf(messages[0]) };
    };
    const { review, messages, text } = await quoted('rewriteLong');
    // Хвост после цитаты — из короткой перезаписи: цитата целиком, дальше то же.
    const short = await quoted('rewrite');
    const tail = short.text.slice(
      short.text.indexOf(short.review.currentText) +
        short.review.currentText.length,
    );

    expect(review.currentText.length).toBeGreaterThan(3000);
    expect(messages).toHaveLength(1);
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text).not.toContain(review.currentText);
    expect(text).toContain(review.currentText.slice(0, 200));
    expect(text.endsWith(tail)).toBe(true);
    expect(text.slice(0, -tail.length).endsWith('…')).toBe(true);
    expect(messages[0]?.text[0]?.styles).toContain('bold');
  });
});

describe('экраны отзывов — «↩️ Мои отзывы» и «Назад»', () => {
  const cases: readonly [AnyScreenDef, string][] = [];
  for (const [def, example] of cases) {
    test(`${def.name} ${example}: пути нет — вариант «↩️ Мои отзывы» есть`, async () => {
      const options = optionsOf(await composed(def, example, false));

      expect(options.map((option) => option.kind)).not.toContain('back');
      expect(
        options.filter((option) => option.label === '↩️ Мои отзывы'),
      ).toHaveLength(1);
    });

    test(`${def.name} ${example}: путь есть — «Назад» вместо «↩️ Мои отзывы»`, async () => {
      const options = optionsOf(await composed(def, example, true));

      expect(options.filter((option) => option.kind === 'back')).toHaveLength(
        1,
      );
      expect(options.map((option) => option.label)).not.toContain(
        '↩️ Мои отзывы',
      );
    });
  }
});

describe('справка по отзыву — подсказка про «Назад»', () => {
  const textOf = (messages: readonly ViewMessage[]) =>
    messages
      .map((message) => message.text.map((f) => f.text).join(''))
      .join('');

  test('путь есть — на одну строку больше, чем без пути, прочие строки те же', async () => {
    const withBack = textOf(
      await composed(ReviewGuideScreenDef, 'default', true),
    ).split('\n');
    const withoutBack = textOf(
      await composed(ReviewGuideScreenDef, 'default', false),
    ).split('\n');

    expect(withBack.filter((line) => !withoutBack.includes(line))).toHaveLength(
      1,
    );
    expect(withoutBack.every((line) => withBack.includes(line))).toBe(true);
  });

  test('пути нет — строки нет: «Назад» не предложен', async () => {
    expect(
      textOf(await composed(ReviewGuideScreenDef, 'default', false)),
    ).not.toContain('«Назад»');
  });
});

describe('ввод отзыва — варианты', () => {
  for (const example of ['toPeer', 'closed']) {
    test(`${example}: варианта «write» нет — текст набирают сразу`, async () => {
      const options = optionsOf(await composed(ReviewWordsScreenDef, example));

      const names = options.flatMap((option) =>
        'name' in option ? [option.name] : [],
      );

      expect(names).not.toContain('write');
    });
  }
});

describe('хаб отзывов — подписи строк', () => {
  test('mixed: строки по порядку карточек — номер, у студента поток, у ментора имя подопечного, ✅ только у отправленных', async () => {
    const { cards } = (await viewOf(ReviewRoundsScreenDef, 'mixed')).data as {
      cards: readonly {
        no: number;
        title: string;
        myRole: string;
        subjectName?: string;
        sent: boolean;
      }[];
    };
    const labels = labelsOf(
      await composed(ReviewRoundsScreenDef, 'mixed'),
      'row',
    );
    /** Подпись без отметки, номера и значения — то, что зависит от роли. */
    const frames = cards.map((card, i) => {
      const value =
        card.myRole === 'mentor' ? (card.subjectName ?? 'студент') : card.title;
      const label = labels[i] ?? '';
      expect(label.includes('✅')).toBe(card.sent);
      expect(label).toContain(`${card.no}. `);
      expect(label).toContain(value);
      return label
        .replace('✅ ', '')
        .replace(`${card.no}`, '')
        .replace(value, '');
    });
    const frameOf = (role: string) =>
      new Set(frames.filter((_, i) => cards[i]?.myRole === role));

    expect(labels).toHaveLength(cards.length);
    expect(frameOf('subject').size).toBe(1);
    expect(frameOf('mentor').size).toBe(1);
    expect([...frameOf('subject')]).not.toEqual([...frameOf('mentor')]);
  });
});

describe('кампания отзывов — подписи строк', () => {
  test('student: строки по порядку адресатов — имя, подпись по роли, ✅ только у написанного отзыва', async () => {
    const { campaign } = (await viewOf(ReviewRoundScreenDef, 'student'))
      .data as {
      campaign: {
        recipients: readonly {
          name: string;
          role: string;
          hasMyReview: boolean;
        }[];
      };
    };
    const { recipients } = campaign;
    const labels = labelsOf(
      await composed(ReviewRoundScreenDef, 'student'),
      'row',
    );
    /** Подпись без отметки и имени — то, что зависит от роли. */
    const frames = recipients.map((recipient, i) => {
      const label = labels[i] ?? '';
      expect(label.includes('✅')).toBe(recipient.hasMyReview);
      expect(label).toContain(recipient.name);
      return label.replace('✅ ', '').replace(recipient.name, '');
    });
    const frameOf = (role: string) =>
      new Set(frames.filter((_, i) => recipients[i]?.role === role));

    expect(labels).toHaveLength(recipients.length);
    expect(frameOf('mentor').size).toBe(1);
    expect(frameOf('student').size).toBe(1);
    expect([...frameOf('mentor')]).not.toEqual([...frameOf('student')]);
  });
});

describe('отзывы потока — представление', () => {
  test('заголовок «💬 Отзывы» — жирным', async () => {
    const [message] = await composed(ScopeReviewsScreenDef, 'toMentor');
    const title = message?.text.find((fragment) =>
      fragment.text.includes('💬 Отзывы'),
    );

    expect(title?.styles).toContain('bold');
  });

  test('«· i/N» — только при нескольких отзывах, номер с единицы', async () => {
    const middle = await preview().screen(ScopeReviewsScreenDef, 'toClassmate');

    expect(middle).toContain('· 2/3');
    for (const example of ['empty', 'toMentor', 'unknownNames']) {
      expect(
        await preview().screen(ScopeReviewsScreenDef, example),
      ).not.toMatch(/· \d+\/\d+/);
    }
  });

  test('дня окончания учёбы нет — строки «🗓» нет', async () => {
    const lines = (
      await preview().screen(ScopeReviewsScreenDef, 'unknownNames')
    ).split('\n');

    expect(lines.some((line) => line.startsWith('🗓'))).toBe(false);
  });

  test('предельный отзыв — текст целиком в одном сообщении до 4096', async () => {
    const { review } = (await viewOf(ScopeReviewsScreenDef, 'longest'))
      .data as { review: { text: string } };
    const messages = await composed(ScopeReviewsScreenDef, 'longest');
    const text = lineTextOf(messages[0]);

    expect(review.text).toHaveLength(REVIEW_TEXT_MAX_LENGTH);
    expect(messages).toHaveLength(1);
    expect(text).toContain(review.text);
    expect(text.length).toBeLessThanOrEqual(4096);
  });
});

describe('тексты отзывов не обещают, что написанное пропадёт', () => {
  test('ни «стереть», ни «удалить», ни «исчезнет» — ни на одном примере', async () => {
    const shown: string[] = [];
    for (const [def, examples] of REVIEW_CASES) {
      for (const example of examples) {
        shown.push(await preview().screen(def, example));
      }
    }
    for (const [def, examples] of REVIEW_NOTICE_CASES) {
      for (const example of examples) {
        shown.push(await preview().notification(def, example));
      }
    }

    const wrong = /стер[её]|сот?р[её]т|удалить|удал[её]н|исчез/i;
    expect(shown.filter((text) => wrong.test(text))).toEqual([]);
  });
});

describe('своё слово рядом с отзывом — представление', () => {
  test('предельный отзыв со своим словом — одно сообщение, обрезанное видно', async () => {
    const { review } = (await viewOf(ScopeReviewsScreenDef, 'longestOwnWord'))
      .data as { review: { text: string; ownWord: { text: string } } };
    const messages = await composed(ScopeReviewsScreenDef, 'longestOwnWord');
    const text = lineTextOf(messages[0]);

    expect(messages).toHaveLength(1);
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text).toContain(review.text);
    expect(text).not.toContain(review.ownWord.text);
    expect(text).toContain('…»');
  });
});

const programText = (messages: readonly ViewMessage[]) =>
  messages
    .map((message) => message.text.map((fragment) => fragment.text).join(''))
    .join('\n');

const PROGRAM_CASES: readonly [AnyScreenDef, string][] = [
  [StreamProgramScreenDef, 'mentor'],
  [StreamProgramScreenDef, 'student'],
  [StreamProgramScreenDef, 'guest'],
  [StreamProgramScreenDef, 'empty'],
  [StreamProgramScreenDef, 'longTitles'],
  [ProgramProjectScreenDef, 'mentor'],
  [ProgramProjectScreenDef, 'student'],
  [ProgramProjectScreenDef, 'missing'],
  [ProgramLessonScreenDef, 'mentor'],
  [ProgramLessonScreenDef, 'student'],
  [ProgramLessonScreenDef, 'guest'],
  [ProgramStepScreenDef, 'mentor'],
  [ProgramStepScreenDef, 'student'],
  [ProgramStepScreenDef, 'completed'],
  [ProgramStepScreenDef, 'finished'],
  [ProgramStepScreenDef, 'closed'],
  [ProgramStepScreenDef, 'stopped'],
  [ProgramStepScreenDef, 'code'],
  [ProgramStepScreenDef, 'file'],
  [ProgramStepScreenDef, 'emptyBody'],
  [ProgramStepScreenDef, 'longText'],
  [ProgramStepScreenDef, 'longCode'],
  [ProgramStepScreenDef, 'longLines'],
  [ProgramStepScreenDef, 'missing'],
];

describe('программа модуля — представления', () => {
  test('каждый пример — одно сообщение', async () => {
    for (const [def, example] of PROGRAM_CASES) {
      expect(await composed(def, example)).toHaveLength(1);
    }
  });

  test('stepDone: каждый пример — одно сообщение', async () => {
    for (const example of STEP_DONE_EXAMPLES) {
      expect(await composed(StepDoneScreenDef, example)).toHaveLength(1);
    }
  });

  test('корень: заголовок жирным, проекты — действия row в порядке данных', async () => {
    const { projects } = (await viewOf(StreamProgramScreenDef, 'mentor'))
      .data as { projects: readonly { label: string }[] };
    const messages = await composed(StreamProgramScreenDef, 'mentor');

    expect(
      messages[0]?.text.find((fragment) => fragment.text.includes('📖')),
    ).toMatchObject({ styles: ['bold'] });
    expect(labelsOf(messages, 'row')).toEqual(
      projects.map((project) => project.label),
    );
  });

  test('шаг с кодом: один блок codeBlock, ограждений в тексте нет', async () => {
    const messages = await composed(ProgramStepScreenDef, 'code');

    expect(
      messages[0]?.text.filter((fragment) =>
        (fragment.styles as readonly string[]).includes('codeBlock'),
      ),
    ).toHaveLength(1);
    expect(programText(messages)).not.toContain('```');
  });
});

/** Показ примера с подставленными данными: границы, которых нет в примерах Def. */
const composedWith = async (
  def: AnyScreenDef,
  example: string,
  data: unknown,
): Promise<readonly ViewMessage[]> =>
  new ScreenComposer(OpenSchoolBotViews.ofSet(), TELEGRAM_CAPABILITIES).compose(
    { ...(await viewOf(def, example)), data },
    true,
  ).messages;

describe('запись на поток — представление', () => {
  test('слово набирают сразу: у экрана со словом нет варианта «enterKey», «📋 К потоку» есть', async () => {
    const options = optionsOf(await composed(StreamEnrollScreenDef, 'openKey'));
    const names = options.flatMap((option) =>
      'name' in option ? [option.name] : [],
    );

    expect(names).not.toContain('enterKey');
    expect(names).not.toContain('join');
    expect(options.map((option) => option.label)).toContain('📋 К потоку');
  });
});

describe('«Вы записаны» — представление', () => {
  test('дата начала — по зоне школы на границе суток: 22:30Z — уже 02.10.2026', async () => {
    const messages = await composedWith(StreamEnrolledScreenDef, 'withGroup', {
      enrolled: {
        state: 'enrolled',
        title: 'JS Core — поток 5',
        startDate: Date.parse('2026-10-01T22:30:00.000Z'),
      },
    });

    expect(programText(messages)).toContain('Обучение начнётся: 02.10.2026');
  });
});

const stepLines = (messages: readonly ViewMessage[]) =>
  programText(messages).split('\n');

/** Строки после крошек: пустая строка, статус, полоса урока, пустая строка, тело. */
const afterCrumbs = (messages: readonly ViewMessage[]) => {
  const lines = stepLines(messages);
  return lines.slice(lines.findIndex((line) => line.startsWith('› Шаг ')) + 1);
};

const BAR_LINE = /^📊 Прогресс урока: \[[█░]{10}\] \d+\/\d+$/;

describe('карточка шага — статус и полоса урока у студента', () => {
  test.each([
    ['student', '▶️ В процессе'],
    ['completed', '✅ Пройден'],
    ['finished', '✅ Пройден'],
    ['closed', '✅ Пройден'],
  ])(
    'пример %s: абзацем после крошек — строка статуса «%s», строка полосы и пустая строка перед телом',
    async (example, status) => {
      const [gap, statusLine, barLine, blank] = afterCrumbs(
        await composed(ProgramStepScreenDef, example),
      );

      expect(gap).toBe('');
      expect(statusLine).toBe(`Статус: ${status}`);
      expect(barLine).toMatch(BAR_LINE);
      expect(blank).toBe('');
    },
  );

  test.each(['longText', 'longCode', 'longLines'])(
    'пример %s: худший случай длины — с шапкой студента (статус и полоса), одно сообщение в пределах 4096',
    async (example) => {
      const messages = await composed(ProgramStepScreenDef, example);
      const [, statusLine, barLine] = afterCrumbs(messages);

      expect(statusLine).toMatch(/^Статус: (✅ Пройден|▶️ В процессе)$/);
      expect(barLine).toMatch(BAR_LINE);
      expect(messages).toHaveLength(1);
      expect(programText(messages).length).toBeLessThanOrEqual(4096);
    },
  );

  test('пример mentor: ни статуса, ни полосы — после крошек пустая строка и тело', async () => {
    const messages = await composed(ProgramStepScreenDef, 'mentor');

    expect(afterCrumbs(messages)[0]).toBe('');
    expect(programText(messages)).not.toContain('📊');
    expect(programText(messages)).not.toContain('Пройден');
    expect(programText(messages)).not.toContain('В процессе');
  });
});

describe('шаг завершён — представление', () => {
  test.each([
    ['lessonInSession', '🎉'],
    ['projectInSession', '🚀'],
    ['programClosed', '🏆'],
  ])('пример %s: заголовок «%s …» — жирным', async (example, marker) => {
    const messages = await composed(StepDoneScreenDef, example);

    expect(
      messages[0]?.text.find((fragment) => fragment.text.includes(marker)),
    ).toMatchObject({ styles: ['bold'] });
  });
});

describe('«✅ Выполнено» — тексты отказов в беседе', () => {
  const composer = () =>
    new ScreenComposer(OpenSchoolBotViews.ofSet(), TELEGRAM_CAPABILITIES);

  test.each([
    [
      StudentErrors.STUDY_CLOSED.code,
      '🔒 Учёба в этом потоке уже закончена — шаг отметить нельзя. Программу можно читать.',
    ],
    [
      StudentErrors.STEP_NOT_CURRENT.code,
      'Отметить можно только текущий шаг — открой его и отметь там.',
    ],
  ])('%s: тексты представления, а не текст домена', async (code, text) => {
    const view = await viewOf(StudyStepScreenDef, 'inSession');

    expect(
      composer().refusal(view, { code, text: 'Текст домена', caught: true }),
    ).toBe(text);
  });

  test('отказ занятия — label ошибки домена: своего текста у видов шага и хаба нет', async () => {
    const error = StudentErrors.SESSION_REQUIRED.make();
    const views = [
      await viewOf(StudyStepScreenDef, 'noSession'),
      await viewOf(StudyHubScreenDef, 'sessionTimedOut'),
    ];

    for (const view of views) {
      expect(
        composer().refusal(view, {
          code: error.code,
          text: error.label,
          caught: true,
        }),
      ).toBe(error.label);
    }
  });

  test('отказ вне `catches` (caught: false) — текст домена как есть', async () => {
    const view = await viewOf(StudyStepScreenDef, 'inSession');

    expect(
      composer().refusal(view, {
        code: StudentErrors.STUDY_CLOSED.code,
        text: 'Текст домена',
        caught: false,
      }),
    ).toBe('Текст домена');
  });
});

describe('поток: ответ команды потерян — текст отказа в беседе', () => {
  const composer = () =>
    new ScreenComposer(OpenSchoolBotViews.ofSet(), TELEGRAM_CAPABILITIES);

  test.each([
    [
      StreamCreateScreenDef,
      'full',
      CoreErrors.SERVICE_UNAVAILABLE.code,
      'Сервис недоступен. Если ты создавал поток, посмотри в «Мои потоки», появился ли он, прежде чем повторять.',
    ],
    [
      StreamCreateScreenDef,
      'full',
      CoreErrors.SERVER_INTERNAL.code,
      'Произошёл сбой. Если ты создавал поток, посмотри в «Мои потоки», появился ли он, прежде чем повторять.',
    ],
    [
      StreamEditScreenDef,
      'enrolling',
      CoreErrors.SERVICE_UNAVAILABLE.code,
      'Сервис недоступен. Если ты менял поток, проверь на его карточке, записалось ли, прежде чем повторять.',
    ],
    [
      StreamEditScreenDef,
      'enrolling',
      CoreErrors.SERVER_INTERNAL.code,
      'Произошёл сбой. Если ты менял поток, проверь на его карточке, записалось ли, прежде чем повторять.',
    ],
  ])(
    '%p, пример %s, %s: где посмотреть, если отправлял',
    async (def, example, code, text) => {
      const view = await viewOf(def, example);

      expect(
        composer().refusal(view, { code, text: 'Текст ядра', caught: true }),
      ).toBe(text);
    },
  );
});

/**
 * Раскладка кнопок: соседи с одним ключом ряда — одна строка, без ключа — своя;
 * вариант — по имени (`back` — по виду).
 */
const layoutOf = (messages: readonly ViewMessage[]): string[][] => {
  const layout: { row?: string; names: string[] }[] = [];
  for (const option of optionsOf(messages)) {
    const name = 'name' in option ? option.name : option.kind;
    const row = 'row' in option ? option.row : undefined;
    const last = layout.at(-1);
    if (row !== undefined && last?.row === row) last.names.push(name);
    else layout.push({ row, names: [name] });
  }
  return layout.map((line) => line.names);
};

describe('ряды однотипных кнопок — ставит представление', () => {
  test('хаб «Моя учёба», занятие идёт: пара занятия, разделы учёбы, выход', async () => {
    expect(layoutOf(await composed(StudyHubScreenDef, 'sessionOpen'))).toEqual([
      ['resumeSession', 'endSession'],
      ['toProgram', 'toProgress'],
      ['mainMenu'],
      ['back'],
    ]);
  });

  test('шаг занятия: «Выполнено» и «Завершить занятие» одним рядом', async () => {
    expect(layoutOf(await composed(StudyStepScreenDef, 'inSession'))).toEqual([
      ['complete', 'end'],
      ['back'],
    ]);
  });

  test('карточка потока у ментора: сведения («Детали», «Отзывы»), люди («Студенты», «Ментор»), управление, выходы — рядами', async () => {
    expect(layoutOf(await composed(StreamCardScreenDef, 'mentor'))).toEqual([
      ['program'],
      ['details', 'reviews'],
      ['students', 'profile'],
      ['activate', 'edit'],
      ['myStreams', 'mainMenu'],
      ['back'],
    ]);
  });
});
