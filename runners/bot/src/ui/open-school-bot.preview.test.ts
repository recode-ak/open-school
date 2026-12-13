import { describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { REVIEW_TEXT_MAX_LENGTH } from '@o-scl/domain/peer-review/contract';
import { StudentErrors } from '@o-scl/domain/stream/contract';
import {
  AlumniReviewDueNotificationDef,
  AlumniReviewScreenDef,
  CandidateNoticeNotificationDef,
  CourseCardScreenDef,
  CourseWishScreenDef,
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
  GroupOutsiderExcludedNotificationDef,
  GroupOutsidersScreenDef,
  GroupRequestScreenDef,
  LessonCardScreenDef,
  MentorInvitedNotificationDef,
  MentorStreamsScreenDef,
  ModuleCardScreenDef,
  ModuleWishScreenDef,
  MyTasksScreenDef,
  OpenSchoolUiSetDef,
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  ProfileReviewsScreenDef,
  ProfileScreenDef,
  ProgramFinishedNotificationDef,
  ProgramLessonScreenDef,
  ProgramProjectScreenDef,
  ProgramStepScreenDef,
  ProjectCardScreenDef,
  QuestionnaireContinueNotificationDef,
  QuestionnaireInvitedNotificationDef,
  QuestionnaireScreenDef,
  RemoveCandidateScreenDef,
  ReviewCampaignScreenDef,
  ReviewGuideScreenDef,
  ReviewHubScreenDef,
  ReviewInputScreenDef,
  ReviewReceivedNotificationDef,
  SchoolCommunityScreenDef,
  SchoolHubScreenDef,
  SchoolInfoScreenDef,
  SchoolReviewsScreenDef,
  ScopeReviewsScreenDef,
  SessionReminderNotificationDef,
  SessionTimedOutNotificationDef,
  StageCardScreenDef,
  StepDoneScreenDef,
  StreamCardScreenDef,
  StreamCatalogScreenDef,
  StreamCompareScreenDef,
  StreamCompletedNotificationDef,
  StreamCreateScreenDef,
  StreamDetailsScreenDef,
  StreamEditScreenDef,
  StreamEnrolledScreenDef,
  StreamEnrollScreenDef,
  StreamInviteScreenDef,
  StreamLeftScreenDef,
  StreamModulePickScreenDef,
  StreamNextChosenScreenDef,
  StreamNextScreenDef,
  StreamProgramScreenDef,
  StreamTopicFinishedNotificationDef,
  StreamTopicWelcomeNotificationDef,
  StudentCardScreenDef,
  StudentEnrolledNotificationDef,
  StudentGroupLeftNotificationDef,
  StudentGroupOutsiderNotificationDef,
  StudentGroupSetupNotificationDef,
  StudentHistoryScreenDef,
  StudentLeftNotificationDef,
  StudentOutcomeScreenDef,
  StudentReinstatedNotificationDef,
  StudentRemovedNotificationDef,
  StudyHubScreenDef,
  StudyOutcomeChangedNotificationDef,
  StudyOutcomeNotificationDef,
  StudyProgressScreenDef,
  StudyStalledNotificationDef,
  StudyStepScreenDef,
  SubjectInvitedNotificationDef,
  TimeZoneScreenDef,
  TopicRemovalSoonNotificationDef,
  WishConfirmedNotificationDef,
  WishInvitedNotificationDef,
} from '@o-scl/ui';
import {
  type AnyNotificationDef,
  type AnyScreenDef,
  type RenderContext,
  ScreenPreview,
  UiIds,
} from 'dmg-ui';
import { ScreenComposer, type ViewMessage } from 'dmg-ui/chat-ui';
import { ExamplePreview } from 'dmg-ui/testing';
import { TELEGRAM_CAPABILITIES } from 'dmg-ui/tg-bot';
import { TelegramSnapshotRenderer } from '../../tests/helpers/telegram-snapshot-renderer';
import { OpenSchoolBotCodes } from './open-school-bot-codes';
import { OpenSchoolBotViews } from './open-school-bot-views';

// Снимки примеров экранов набора через представления беседы (D-80): текст и
// подписи вариантов в возможностях Telegram. Точечные проверки — то, чего
// снимок текста не различает или что легко потерять при его обновлении:
// ссылка и жирный заголовок хаба, «Назад» у экранов школы — автокнопка
// беседы при непустом пути (D-UI-108), нет индикатора у одного отзыва,
// «неизвестно» вместо имени, имя варианта (снимок печатает только подпись),
// дата начала — по зоне школы на границе суток.

const context: RenderContext = {
  locale: 'ru-RU',
  timeZone: TEST_SCHOOL.timeZone,
  delegate: false,
  readOnly: false,
};

const codes = () => OpenSchoolBotCodes.ofSet(TEST_SCHOOL);

/** Субъект с ролями школы: «Мои потоки» показывают «➕ Создать поток» по `isSchoolMentor()`. */
const subjectWith = (roles: { mentor?: boolean; admin?: boolean }) => ({
  uuid: '00000000-0000-4000-8000-0000000a0002',
  isSchoolMentor: () => roles.mentor === true,
  isSchoolOrganizer: () => false,
  isAdmin: () => roles.admin === true,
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
  [SchoolInfoScreenDef, 'withSite'],
  [SchoolInfoScreenDef, 'noSite'],
  [SchoolReviewsScreenDef, 'empty'],
  [SchoolReviewsScreenDef, 'single'],
  [SchoolReviewsScreenDef, 'middle'],
  [SchoolReviewsScreenDef, 'unknownNames'],
  [CourseWishScreenDef, 'none'],
  [CourseWishScreenDef, 'expressed'],
  [CourseWishScreenDef, 'pending'],
  [CourseWishScreenDef, 'pendingNoProgress'],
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
  [StreamCardScreenDef, 'mentorRequests'],
  [StreamCardScreenDef, 'longDescription'],
  [StreamCardScreenDef, 'noNick'],
  [StreamCardScreenDef, 'temporary'],
  [StreamEditScreenDef, 'enrolling'],
  [StreamEditScreenDef, 'started'],
  [StreamEditScreenDef, 'completed'],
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
  [StreamLeftScreenDef, 'left'],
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
  [StudyStepScreenDef, 'notCurrent'],
  [StudyStepScreenDef, 'finished'],
  [StudyStepScreenDef, 'missing'],
  [StudyStepScreenDef, 'afterSwitch'],
  [StudyHubScreenDef, 'sessionNone'],
  [StudyHubScreenDef, 'sessionOpen'],
  [StudyHubScreenDef, 'sessionTimedOut'],
  [StudyHubScreenDef, 'sessionLast'],
  [StudyHubScreenDef, 'sessionReconstructed'],
  [StudyHubScreenDef, 'waiting'],
  [StudyHubScreenDef, 'programDone'],
  [StudyHubScreenDef, 'advanced'],
  [StudyHubScreenDef, 'notAdvanced'],
  [StudyHubScreenDef, 'unfinished'],
  [StudyHubScreenDef, 'streamEnded'],
  [StudyHubScreenDef, 'left'],
  [StudyHubScreenDef, 'all'],
  [StudyHubScreenDef, 'twoLive'],
  [StudyHubScreenDef, 'empty'],
  [StudyHubScreenDef, 'withReviews'],
  [StudyProgressScreenDef, 'full'],
  [StudyProgressScreenDef, 'noCurrent'],
  [StudyProgressScreenDef, 'noTime'],
  [StudyProgressScreenDef, 'withSessions'],
  [StudyProgressScreenDef, 'noClosed'],
  [StudyProgressScreenDef, 'noSessions'],
  [StudyProgressScreenDef, 'guestStudying'],
  [StudyProgressScreenDef, 'guestProgramDone'],
  [StudyProgressScreenDef, 'guestLeft'],
  [StudyProgressScreenDef, 'mentorStudying'],
  [StudyProgressScreenDef, 'mentorProgramDone'],
  [StudyProgressScreenDef, 'mentorOutcome'],
  [StudyProgressScreenDef, 'mentorLeft'],
  [ReviewHubScreenDef, 'empty'],
  [ReviewHubScreenDef, 'student'],
  [ReviewHubScreenDef, 'completed'],
  [ReviewHubScreenDef, 'mixed'],
  [ReviewHubScreenDef, 'unnamedSubject'],
  [ReviewHubScreenDef, 'paged'],
  [ReviewCampaignScreenDef, 'student'],
  [ReviewCampaignScreenDef, 'unnamed'],
  [ReviewCampaignScreenDef, 'dropped'],
  [ReviewCampaignScreenDef, 'neverStarted'],
  [ReviewCampaignScreenDef, 'mentor'],
  [ReviewCampaignScreenDef, 'mentorDropped'],
  [ReviewCampaignScreenDef, 'closed'],
  [ReviewCampaignScreenDef, 'missing'],
  [ReviewInputScreenDef, 'toPeer'],
  [ReviewInputScreenDef, 'toMentorCompleted'],
  [ReviewInputScreenDef, 'toMentorDropped'],
  [ReviewInputScreenDef, 'toMentorNeverStarted'],
  [ReviewInputScreenDef, 'mentorToStudent'],
  [ReviewInputScreenDef, 'rewrite'],
  [ReviewInputScreenDef, 'rewriteUnnamed'],
  [ReviewInputScreenDef, 'closed'],
  [ReviewInputScreenDef, 'missing'],
  [ReviewInputScreenDef, 'noRecipient'],
  [ReviewGuideScreenDef, 'default'],
  [ScopeReviewsScreenDef, 'empty'],
  [ScopeReviewsScreenDef, 'toMentor'],
  [ScopeReviewsScreenDef, 'toClassmate'],
  [ScopeReviewsScreenDef, 'toStudent'],
  [ScopeReviewsScreenDef, 'unknownNames'],
  [RemoveCandidateScreenDef, 'candidate'],
  [RemoveCandidateScreenDef, 'viewer'],
  [RemoveCandidateScreenDef, 'alreadyGone'],
  [RemoveCandidateScreenDef, 'noName'],
  [RemoveCandidateScreenDef, 'long'],
  [GroupRequestScreenDef, 'pending'],
  [GroupRequestScreenDef, 'noProfile'],
  [GroupRequestScreenDef, 'approved'],
  [GroupRequestScreenDef, 'declined'],
  [GroupRequestScreenDef, 'long'],
  [GroupRequestScreenDef, 'noNick'],
  [GroupRequestScreenDef, 'temporary'],
  [GroupRequestScreenDef, 'closed'],
  [GroupRequestScreenDef, 'closedNoNick'],
  [MyTasksScreenDef, 'request'],
  [MyTasksScreenDef, 'noNick'],
  [MyTasksScreenDef, 'noProfile'],
  [MyTasksScreenDef, 'today'],
  [MyTasksScreenDef, 'noMoment'],
  [MyTasksScreenDef, 'approvedNext'],
  [MyTasksScreenDef, 'declinedLast'],
  [MyTasksScreenDef, 'already'],
  [MyTasksScreenDef, 'empty'],
  [MyTasksScreenDef, 'other'],
  [MyTasksScreenDef, 'long'],
  [MyTasksScreenDef, 'closedChat'],
  [MyTasksScreenDef, 'outsider'],
  [MyTasksScreenDef, 'outsiderClosedChat'],
  [MyTasksScreenDef, 'outsiderToday'],
  [MyTasksScreenDef, 'outsiderNoMoment'],
  [MyTasksScreenDef, 'keptNext'],
  [MyTasksScreenDef, 'excludedLast'],
  [MyTasksScreenDef, 'outsiderAlready'],
  [MyTasksScreenDef, 'outsiderGone'],
  [MyTasksScreenDef, 'outsiderLong'],
  [MyTasksScreenDef, 'questionnaire'],
  [MyTasksScreenDef, 'questionnaireNoCourse'],
  [MyTasksScreenDef, 'questionnaireLong'],
  [EnrollmentRequestsScreenDef, 'page1'],
  [EnrollmentRequestsScreenDef, 'last'],
  [EnrollmentRequestsScreenDef, 'single'],
  [EnrollmentRequestsScreenDef, 'noName'],
  [EnrollmentRequestsScreenDef, 'longest'],
  [EnrollmentRequestsScreenDef, 'empty'],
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
  [QuestionnaireScreenDef, 'scale'],
  [QuestionnaireScreenDef, 'likertInvite'],
  [QuestionnaireScreenDef, 'completed'],
  [QuestionnaireScreenDef, 'abandoned'],
  [QuestionnaireScreenDef, 'longQuestion'],
  [ProfileScreenDef, 'own'],
  [ProfileScreenDef, 'ownTemporary'],
  [ProfileScreenDef, 'other'],
  [ProfileScreenDef, 'otherNoNick'],
  [ProfileScreenDef, 'newcomer'],
  [ProfileScreenDef, 'everything'],
  [TimeZoneScreenDef, 'unset'],
  [TimeZoneScreenDef, 'set'],
  [TimeZoneScreenDef, 'custom'],
  [TimeZoneScreenDef, 'list'],
  [ProfileMentoringScreenDef, 'first'],
  [ProfileMentoringScreenDef, 'managed'],
  [ProfileMentoringScreenDef, 'finished'],
  [ProfileMentoringScreenDef, 'single'],
  [ProfileMentoringScreenDef, 'empty'],
  [ProfileAuthoringScreenDef, 'course'],
  [ProfileAuthoringScreenDef, 'single'],
  [ProfileAuthoringScreenDef, 'noUsage'],
  [ProfileReviewsScreenDef, 'single'],
  [ProfileReviewsScreenDef, 'middle'],
  [ProfileReviewsScreenDef, 'empty'],
];

const NOTIFICATION_CASES: readonly [AnyNotificationDef, string][] = [
  [WishInvitedNotificationDef, 'course'],
  [WishInvitedNotificationDef, 'module'],
  [WishConfirmedNotificationDef, 'sample'],
  [WishConfirmedNotificationDef, 'noName'],
  [SubjectInvitedNotificationDef, 'completed'],
  [SubjectInvitedNotificationDef, 'dropped'],
  [SubjectInvitedNotificationDef, 'neverStarted'],
  [MentorInvitedNotificationDef, 'completed'],
  [MentorInvitedNotificationDef, 'left'],
  [MentorInvitedNotificationDef, 'noName'],
  [ReviewReceivedNotificationDef, 'classmate'],
  [ReviewReceivedNotificationDef, 'student'],
  [ReviewReceivedNotificationDef, 'mentor'],
  [ReviewReceivedNotificationDef, 'noName'],
  [StudyStalledNotificationDef, 'first'],
  [StudyStalledNotificationDef, 'repeat'],
  [SessionReminderNotificationDef, 'at20'],
  [SessionReminderNotificationDef, 'at10'],
  [SessionTimedOutNotificationDef, 'default'],
  [CandidateNoticeNotificationDef, 'candidate'],
  [CandidateNoticeNotificationDef, 'neverWarned'],
  [CandidateNoticeNotificationDef, 'noName'],
  [CandidateNoticeNotificationDef, 'long'],
  [StudentRemovedNotificationDef, 'removed'],
  [StudentRemovedNotificationDef, 'otherStream'],
  [StudentRemovedNotificationDef, 'byMentor'],
  [StudentLeftNotificationDef, 'left'],
  [StudentLeftNotificationDef, 'noName'],
  [StudentGroupOutsiderNotificationDef, 'outsider'],
  [StudentGroupOutsiderNotificationDef, 'noNick'],
  [StudentGroupOutsiderNotificationDef, 'noProfile'],
  [StudentGroupOutsiderNotificationDef, 'long'],
  [StudentGroupOutsiderNotificationDef, 'markdown'],
  [StudentGroupSetupNotificationDef, 'history'],
  [StudentGroupSetupNotificationDef, 'both'],
  [GroupJoinRequestNotificationDef, 'request'],
  [GroupJoinRequestNotificationDef, 'noNick'],
  [GroupJoinRequestNotificationDef, 'noProfile'],
  [GroupJoinRequestNotificationDef, 'long'],
  [GroupJoinRequestNotificationDef, 'markdown'],
  [GroupJoinRequestReceivedNotificationDef, 'received'],
  [GroupJoinRequestLingeredNotificationDef, 'lingered'],
  [GroupJoinRequestLingeringReminderNotificationDef, 'request'],
  [GroupJoinRequestLingeringReminderNotificationDef, 'noNick'],
  [GroupJoinRequestLingeringReminderNotificationDef, 'noProfile'],
  [GroupJoinRequestLingeringReminderNotificationDef, 'long'],
  [GroupJoinRequestLingeringReminderNotificationDef, 'markdown'],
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
  [StudentEnrolledNotificationDef, 'enrolled'],
  [StudentEnrolledNotificationDef, 'noName'],
  [StudentEnrolledNotificationDef, 'long'],
  [StudentEnrolledNotificationDef, 'markdown'],
  [EnrollmentRequestedNotificationDef, 'request'],
  [EnrollmentRequestedNotificationDef, 'noName'],
  [EnrollmentRequestedNotificationDef, 'long'],
  [EnrollmentRequestedNotificationDef, 'markdown'],
  [EnrollmentApprovedNotificationDef, 'approved'],
  [EnrollmentApprovedNotificationDef, 'noLink'],
  [EnrollmentApprovedNotificationDef, 'long'],
  [EnrollmentApprovedNotificationDef, 'markdown'],
  [EnrollmentApprovedNotificationDef, 'noTitle'],
  [EnrollmentDeclinedNotificationDef, 'declined'],
  [EnrollmentDeclinedNotificationDef, 'long'],
  [EnrollmentDeclinedNotificationDef, 'markdown'],
  [StudentReinstatedNotificationDef, 'reinstated'],
  [StudentReinstatedNotificationDef, 'noLink'],
  [StudentReinstatedNotificationDef, 'noProgress'],
  [StudentReinstatedNotificationDef, 'long'],
  [StudentReinstatedNotificationDef, 'markdown'],
  [StudentReinstatedNotificationDef, 'noTitle'],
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
  [TopicRemovalSoonNotificationDef, 'advanced'],
  [TopicRemovalSoonNotificationDef, 'notAdvanced'],
  [TopicRemovalSoonNotificationDef, 'noDay'],
  [TopicRemovalSoonNotificationDef, 'long'],
  [TopicRemovalSoonNotificationDef, 'markdown'],
  [ProgramFinishedNotificationDef, 'finished'],
  [ProgramFinishedNotificationDef, 'noName'],
  [ProgramFinishedNotificationDef, 'long'],
  [StudyOutcomeNotificationDef, 'advanced'],
  [StudyOutcomeNotificationDef, 'advancedLastModule'],
  [StudyOutcomeNotificationDef, 'notAdvanced'],
  [StudyOutcomeNotificationDef, 'unfinished'],
  [StudyOutcomeNotificationDef, 'long'],
  [StudyOutcomeNotificationDef, 'markdown'],
  [QuestionnaireContinueNotificationDef, 'course'],
  [QuestionnaireContinueNotificationDef, 'noCourse'],
  [QuestionnaireInvitedNotificationDef, 'sample'],
];

const STUDENTS_CASES: readonly [AnyScreenDef, readonly string[]][] = [
  [
    StudentCardScreenDef,
    [
      'byStreamStudying',
      'byStreamStudyingGuest',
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
      'withReviews',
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
    ['live', 'completed', 'all', 'empty', 'withReviews'],
  ],
  [
    StudentOutcomeScreenDef,
    ['studying', 'completed', 'enrolled', 'left', 'noName', 'viewer'],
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
    test(`${def.name} ${example}`, () => {
      expect(preview().notification(def, example)).toMatchSnapshot();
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
    test(`studyOutcomeChanged ${example}`, () => {
      expect(
        preview().notification(StudyOutcomeChangedNotificationDef, example),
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
  'homeMenu helpOpen': 'снимок в open-school-bot-home.test.ts',
  'homeMenu anonymous': 'снимок в open-school-bot-home.test.ts',
  'homeMenu nameMissing': 'снимок в open-school-bot-home.test.ts',
  'homeMenu organizer': 'снимок в open-school-bot-home.test.ts',
  'reviewInput rewriteLong':
    'предельный текст на 4096 знаков: точечная проверка «ввод отзыва — цитата перезаписи»',
  'scopeReviews longest':
    'предельный текст на 4096 знаков: точечная проверка «предельный отзыв»',
};

describe('полнота таблиц снимков', () => {
  test('каждый пример экрана и уведомления набора — в таблице снимков или в списке «без снимка» с причиной', () => {
    const snapshotted = new Set<string>([
      ...[...SCREEN_CASES, ...NOTIFICATION_CASES].map(
        ([def, example]) => `${def.name} ${example}`,
      ),
      ...[...STUDENTS_CASES, ...MENTORING_CASES].flatMap(([def, examples]) =>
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
});

describe('группа студентов — примеры и точечные проверки', () => {
  test('заявка ждёт решения: показаны «✅ Принять» и «❌ Отклонить», причина «Основания войти нет: …»', async () => {
    const text = await preview().screen(GroupRequestScreenDef, 'pending');

    expect(text).toContain('Основания войти нет:');
    expect(text).toContain('[✅ Принять]\n[❌ Отклонить]');
  });

  test.each([
    ['approved', '✅ Заявка принята: человек в группе студентов.'],
    ['declined', '❌ Заявка отклонена: в группу человек не войдёт.'],
  ])(
    'заявка в примере «%s»: строка итога есть, действий «Принять» и «Отклонить» нет',
    async (example, label) => {
      const text = await preview().screen(GroupRequestScreenDef, example);

      expect(text).toContain(label);
      expect(text).not.toContain('Принять');
      expect(text).not.toContain('Отклонить');
    },
  );

  test('«Участники без основания», пример «list»: у каждой строки своя кнопка «🚪 Исключить: …», пояснение про исключение есть', async () => {
    const text = await preview().screen(GroupOutsidersScreenDef, 'list');

    expect(text.match(/\[🚪 Исключить: [^\]]+\]/g)?.length).toBeGreaterThan(1);
    expect(text).toContain(
      'Исключённому бот напишет, почему и как вернуться; с пометкой ✉️ — не сможет, напиши сам.',
    );
  });

  test('«Участники без основания», пример «empty»: «✅ Участников без основания нет.», кнопок исключения нет', async () => {
    const text = await preview().screen(GroupOutsidersScreenDef, 'empty');

    expect(text).toContain('✅ Участников без основания нет.');
    expect(text).not.toContain('🚪 Исключить');
  });

  test('уведомление «Участник без основания», пример «outsider»: тексты ux дословно', () => {
    expect(
      preview().notification(StudentGroupOutsiderNotificationDef, 'outsider'),
    ).toBe(
      '⚠️ В группу студентов вошёл участник без основания: Аскар Жумабаев (@askar_zh).\nОснований остаться в группе нет.',
    );
  });

  test('уведомление «Участник без основания», пример «noProfile»: первая строка без имени', () => {
    expect(
      preview().notification(StudentGroupOutsiderNotificationDef, 'noProfile'),
    ).toBe(
      '⚠️ В группу студентов вошёл участник без основания.\nОснований остаться в группе нет.',
    );
  });

  test('уведомление «Заявка в группу студентов», пример «noProfile»: первая строка без имени, вторая — решение нужно', () => {
    expect(
      preview().notification(GroupJoinRequestNotificationDef, 'noProfile'),
    ).toBe(
      '🙋 Заявка в группу студентов.\nОснования войти нет — нужно решение.',
    );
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
  test('вариант «👥 Сообщество» есть, ссылки на сообщество в тексте нет', async () => {
    const messages = await composed(SchoolHubScreenDef, 'full');
    const [message] = messages;

    expect(optionsOf(messages).map((option) => option.label)).toContain(
      '👥 Сообщество',
    );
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
    [SchoolReviewsScreenDef, 'middle'],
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

  test('общая карточка отзыва: шапка учёбы — поток, ментор, срок; адресат — ментор', async () => {
    const lines = (
      await preview().screen(SchoolReviewsScreenDef, 'single')
    ).split('\n');

    expect(lines).toContain('📚 Поток: «JS Core — Поток 1»');
    expect(lines).toContain('🧭 Ментор потока: Алексей Ментор');
    expect(lines).toContain('🗓 Учёба: 01.09.2026 — 18.09.2026');
    expect(lines).toContain('📅 Отзыв написан: 20.09.2026');
    expect(lines).toContain('✍️ От: Иван Студент (студент, завершил и прошел)');
    expect(lines).toContain('👤 Кому: Алексей Ментор (ментор)');
  });
});

const labelsOf = (messages: readonly ViewMessage[], kind: string) =>
  optionsOf(messages)
    .filter((option) => option.kind === kind)
    .map((option) => option.label);

describe('ввод отзыва — цитата перезаписи', () => {
  test('предельный текст — одно сообщение до 4096, цитата усечена «…», хвост и жирный заголовок на месте', async () => {
    const { review } = (await viewOf(ReviewInputScreenDef, 'rewriteLong'))
      .data as { review: { currentText: string } };
    const messages = await composed(ReviewInputScreenDef, 'rewriteLong');
    const [message] = messages;
    const text = message?.text.map((fragment) => fragment.text).join('') ?? '';

    expect(review.currentText.length).toBeGreaterThan(3000);
    expect(messages).toHaveLength(1);
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text).not.toContain(review.currentText);
    expect(text).toContain(review.currentText.slice(0, 200));
    expect(text).toContain('…');
    expect(text).toContain('Отправь новый текст');
    expect(text.indexOf('…')).toBeLessThan(text.indexOf('Отправь новый текст'));
    expect(message?.text[0]?.styles).toContain('bold');
  });
});

describe('экраны отзывов — «↩️ Мои отзывы» и «Назад»', () => {
  const cases: readonly [AnyScreenDef, string][] = [
    [ReviewCampaignScreenDef, 'student'],
    [ReviewCampaignScreenDef, 'missing'],
    [ReviewInputScreenDef, 'toPeer'],
    [ReviewInputScreenDef, 'missing'],
    [ReviewGuideScreenDef, 'default'],
  ];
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

  test('путь есть — строка «Вернуться к отзыву — «Назад».»', async () => {
    expect(
      textOf(await composed(ReviewGuideScreenDef, 'default', true)),
    ).toContain('Вернуться к отзыву — «Назад».');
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
      const options = optionsOf(await composed(ReviewInputScreenDef, example));

      const names = options.flatMap((option) =>
        'name' in option ? [option.name] : [],
      );

      expect(names).not.toContain('write');
    });
  }
});

describe('хаб отзывов — окон нет', () => {
  test('заглушка говорит, когда открывается окно: итог студента в потоке, а не закрытие потока', async () => {
    const text = await preview().screen(ReviewHubScreenDef, 'empty');

    expect(text).toContain(
      'окно открывается на 7 дней, когда студент завершает учёбу в потоке или уходит из него',
    );
    expect(text).not.toContain('после завершения потока');
  });
});

describe('хаб отзывов — подписи строк', () => {
  test('mixed: «N. Поток «…»» у студента, «N. Отзыв: {Имя}» у ментора, ✅ только у выполненных', async () => {
    const labels = labelsOf(await composed(ReviewHubScreenDef, 'mixed'), 'row');

    expect(labels).toHaveLength(4);
    expect(labels[0]).toContain('1. Поток «JS Core — Поток 1»');
    expect(labels[0]).not.toContain('✅');
    expect(labels[1]).toContain('✅');
    expect(labels[1]).toContain('2. Поток «JS Core — Поток 2»');
    expect(labels[2]).toContain('✅');
    expect(labels[2]).toContain('3. Отзыв: Иван Студентов');
    expect(labels[3]).not.toContain('✅');
    expect(labels[3]).toContain('4. Отзыв: Ольга Студентова');
  });
});

describe('кампания отзывов — подписи строк', () => {
  test('student: «Ментор — Имя» и «Одногруппник — Имя», ✅ только у написанного отзыва', async () => {
    const labels = labelsOf(
      await composed(ReviewCampaignScreenDef, 'student'),
      'row',
    );

    expect(labels).toHaveLength(3);
    expect(labels[0]).toContain('Ментор — Алексей Ментор');
    expect(labels[0]).not.toContain('✅');
    expect(labels[1]).toContain('✅');
    expect(labels[1]).toContain('Одногруппник — Пётр Одногруппников');
    expect(labels[2]).toContain('Одногруппник — Мария Одногруппникова');
    expect(labels[2]).not.toContain('✅');
  });
});

const lineTextOf = (message: ViewMessage | undefined) =>
  message?.text.map((fragment) => fragment.text).join('') ?? '';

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

  test('заголовок — «Отзывы потока», поток — в шапке карточки', async () => {
    const [first] = (
      await preview().screen(ScopeReviewsScreenDef, 'toClassmate')
    ).split('\n');

    expect(first).toBe('💬 Отзывы потока · 2/3');
  });

  test('карточка: шапка учёбы — повод без имени и исхода (они в «От» / «Кому»), поток, ментор, срок; дата, кто кому — роль и статус', async () => {
    const lines = (
      await preview().screen(ScopeReviewsScreenDef, 'toClassmate')
    ).split('\n');

    expect(lines).toContain('🎯 Повод: завершение потока');
    expect(lines).toContain('📚 Поток: «JS Core — Поток 1»');
    expect(lines).toContain('🧭 Ментор потока: Алексей Ментор');
    expect(lines).toContain('🗓 Учёба: 01.09.2026 — 18.09.2026');
    expect(lines).toContain('📅 Отзыв написан: 20.09.2026');
    expect(lines).toContain('✍️ От: Иван Студентов (студент, забросил)');
    expect(lines).toContain('👤 Кому: Ольга Студентова (студент, учится)');
    expect(lines).toContain('💬 «Надёжный напарник по проекту.»');
  });

  test('ментор — роль без статуса', async () => {
    const lines = (
      await preview().screen(ScopeReviewsScreenDef, 'toStudent')
    ).split('\n');

    expect(lines).toContain('✍️ От: Алексей Ментор (ментор)');
    expect(lines).toContain(
      '👤 Кому: Иван Студентов (студент, завершил и не прошел)',
    );
  });

  test('имён и повода нет — «неизвестно», строки повода нет', async () => {
    const lines = (
      await preview().screen(ScopeReviewsScreenDef, 'unknownNames')
    ).split('\n');

    expect(lines).toContain('✍️ От: неизвестно (студент, не начал)');
    expect(lines).toContain('👤 Кому: неизвестно (студент)');
    expect(lines.some((line) => line.startsWith('🎯'))).toBe(false);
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

describe('уведомления отзывов — тексты', () => {
  const ids = new UiIds(OpenSchoolUiSetDef);
  /** Текст уведомления по данным, а не по имени примера. */
  const textOf = (def: AnyNotificationDef, data: unknown) =>
    OpenSchoolBotViews.ofSet().notification(ids.notification(def)).text(data);

  const TITLE = 'JS Core — Поток 1';
  const subject = (outcome: string) =>
    textOf(SubjectInvitedNotificationDef, {
      context: 'stream_fate',
      title: TITLE,
      outcome,
    });
  const mentor = (outcome: string, name?: string) =>
    textOf(MentorInvitedNotificationDef, {
      context: 'stream_fate',
      title: TITLE,
      outcome,
      ...(name === undefined ? {} : { name }),
    });

  test('субъекту: «завершил и прошел» и «завершил и не прошел» читаются одним текстом', () => {
    expect(subject('completed_passed')).toContain(TITLE);
    expect(subject('completed_not_passed')).toBe(subject('completed_passed'));
  });

  test('ментору: «завершил и прошел» и «завершил и не прошел» читаются одним текстом', () => {
    expect(mentor('completed_passed', 'Иван Студентов')).toContain(TITLE);
    expect(mentor('completed_not_passed', 'Иван Студентов')).toBe(
      mentor('completed_passed', 'Иван Студентов'),
    );
  });

  test('ментору: «забросил» и «не начал» читаются одним текстом, отличным от «завершил»', () => {
    expect(mentor('never_started', 'Иван Студентов')).toBe(
      mentor('dropped', 'Иван Студентов'),
    );
    expect(mentor('dropped', 'Иван Студентов')).not.toBe(
      mentor('completed_passed', 'Иван Студентов'),
    );
  });

  test('ментору без имени — «студент»', () => {
    expect(mentor('never_started')).toContain(
      'Твой подопечный студент покинул обучение',
    );
    expect(mentor('never_started')).not.toContain('undefined');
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

  test('корень: заголовок жирным, проекты — действия row', async () => {
    const messages = await composed(StreamProgramScreenDef, 'mentor');

    expect(
      messages[0]?.text.find((fragment) => fragment.text.includes('📖')),
    ).toMatchObject({ styles: ['bold'] });
    expect(labelsOf(messages, 'row')).toEqual([
      '1. Введение в архитектуру',
      '2. Паттерны проектирования',
    ]);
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
  test('слово набирают сразу: у экрана со словом нет варианта «enterKey», «К потоку» есть', async () => {
    const options = optionsOf(await composed(StreamEnrollScreenDef, 'openKey'));
    const names = options.flatMap((option) =>
      'name' in option ? [option.name] : [],
    );

    expect(names).not.toContain('enterKey');
    expect(names).not.toContain('join');
    expect(options.map((option) => option.label)).toContain('К потоку');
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

  test('данные студента: текст целиком — крошки, статус, полоса «Прогресс урока», тело', async () => {
    const messages = await composedWith(ProgramStepScreenDef, 'student', {
      step: {
        crumbs: [
          {
            level: 'project',
            title: 'Основы',
            position: { index: 0, total: 2 },
          },
          {
            level: 'lesson',
            title: 'Переменные',
            position: { index: 0, total: 2 },
          },
        ],
        title: 'Объявление',
        place: { position: { index: 1, total: 3 } },
        body: { kind: 'text', text: 'Тело шага.' },
        status: 'current',
        lessonProgress: { completed: 1, total: 3 },
      },
    });

    expect(programText(messages)).toBe(
      [
        '📖 Программа модуля',
        '› Проект 1/2: Основы',
        '› Урок 1/2: Переменные',
        '› Шаг 2/3: Объявление',
        '',
        'Статус: ▶️ В процессе',
        '📊 Прогресс урока: [███░░░░░░░] 1/3',
        '',
        'Тело шага.',
      ].join('\n'),
    );
  });
});

describe('шаг завершён — представление', () => {
  const NEXT = {
    projectId: '00000000-0000-4000-8000-0000000f0001',
    lessonId: '00000000-0000-4000-8000-0000000f0002',
    stepId: '00000000-0000-4000-8000-0000000f0003',
  };

  test('пример lessonInSession: жирный заголовок урока, прогресс по модулю абзацем и по проекту строкой', async () => {
    const messages = await composedWith(StepDoneScreenDef, 'lessonInSession', {
      done: {
        level: 'lesson',
        title: 'Переменные',
        module: { completed: 3, total: 5 },
        project: { completed: 3, total: 4 },
        next: NEXT,
      },
    });

    expect(programText(messages)).toBe(
      [
        '🎉 Урок «Переменные» пройден!',
        '',
        '📊 Прогресс по модулю: [██████░░░░] 3/5',
        '📊 Прогресс по проекту: [████████░░] 3/4',
      ].join('\n'),
    );
    expect(
      messages[0]?.text.find((fragment) => fragment.text.includes('🎉')),
    ).toMatchObject({ styles: ['bold'] });
  });

  test('пример projectInSession: жирный заголовок проекта и прогресс по модулю, прогресса проекта нет', async () => {
    const messages = await composedWith(StepDoneScreenDef, 'projectInSession', {
      done: {
        level: 'project',
        title: 'Основы JavaScript',
        module: { completed: 4, total: 5 },
        next: NEXT,
      },
    });

    expect(programText(messages)).toBe(
      [
        '🚀 Проект «Основы JavaScript» пройден!',
        '',
        '📊 Прогресс по модулю: [████████░░] 4/5',
      ].join('\n'),
    );
    expect(
      messages[0]?.text.find((fragment) => fragment.text.includes('🚀')),
    ).toMatchObject({ styles: ['bold'] });
  });

  test('пример programClosed: «Программа модуля пройдена» — итог ставит ментор, не «поток завершён»', async () => {
    const messages = await composedWith(StepDoneScreenDef, 'programClosed', {
      done: { level: 'program', module: { completed: 5, total: 5 } },
    });

    expect(programText(messages)).toBe(
      [
        '🏆 Программа модуля пройдена!',
        'Итог поставит ментор.',
        '',
        '📊 Прогресс по модулю: [██████████] 5/5',
      ].join('\n'),
    );
    expect(programText(messages)).not.toContain('Поток полностью завершён');
    expect(
      messages[0]?.text.find((fragment) => fragment.text.includes('🏆')),
    ).toMatchObject({ styles: ['bold'] });
  });

  test('пример missing: не студент потока — одна строка предупреждения', async () => {
    const messages = await composed(StepDoneScreenDef, 'missing');

    expect(programText(messages)).toBe(
      '⚠️ Страница доступна только студенту потока',
    );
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

/** Раскладка кнопок: соседи с одним ключом ряда — одна строка, без ключа — своя. */
const layoutOf = (messages: readonly ViewMessage[]): string[][] => {
  const layout: { row?: string; labels: string[] }[] = [];
  for (const option of optionsOf(messages)) {
    const row = 'row' in option ? option.row : undefined;
    const last = layout.at(-1);
    if (row !== undefined && last?.row === row) last.labels.push(option.label);
    else layout.push({ row, labels: [option.label] });
  }
  return layout.map((line) => line.labels);
};

describe('ряды однотипных кнопок — ставит представление', () => {
  test('хаб «Моя учёба», занятие идёт: пара занятия, разделы учёбы, выход', async () => {
    expect(layoutOf(await composed(StudyHubScreenDef, 'sessionOpen'))).toEqual([
      ['▶️ Продолжить занятие', '⏹ Завершить занятие'],
      ['📖 Программа модуля', '📊 Мой прогресс'],
      ['↩️ Главное меню'],
      ['Назад'],
    ]);
  });

  test('шаг занятия: «Выполнено» и «Завершить занятие» одним рядом', async () => {
    expect(layoutOf(await composed(StudyStepScreenDef, 'inSession'))).toEqual([
      ['✅ Выполнено', '⏹ Завершить занятие'],
      ['Назад'],
    ]);
  });

  test('карточка потока у ментора: сведения («Детали», «Отзывы»), люди («Студенты», «Ментор»), управление, выходы — рядами', async () => {
    expect(layoutOf(await composed(StreamCardScreenDef, 'mentor'))).toEqual([
      ['📖 Программа модуля'],
      ['📋 Детали', '💬 Отзывы'],
      ['👥 Студенты', '👤 Ментор'],
      ['🚀 Запустить', '✏️ Изменить'],
      ['📋 Мои потоки', '↩️ Главное меню'],
      ['Назад'],
    ]);
  });
});
