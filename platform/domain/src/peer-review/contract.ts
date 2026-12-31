/**
 * Контракт модуля peer-review: паспорт, Def операций кампаний, события и
 * ошибки; Ar, Policy и DQS — по нужде зависимых (D-45, D-69).
 */
export { PeerReviewModuleDef } from './peer-review.module';
/**
 * Кто: UI «На мне» (вклады задач отзывов), модуль задач.
 * Зачем: вид задачи отзывов и форма её `refs` — UI разбирает по ним задачу.
 */
export {
  PEER_REVIEW_TASK_KINDS,
  PeerReviewTaskRefs,
} from './peer-review-tasks.const';
export type { WindowMiss } from './peer-review-tasks.types';
/** Кто: описание UI, ввод отзыва. Зачем: пределы поля и тексты. */
/** Кто: экраны отзывов. Зачем: роли автора и адресата по направлению — одно место. */
export {
  AUTHOR_ROLE,
  RECIPIENT_ROLE,
  REVIEW_TEXT_MAX_LENGTH,
  REVIEW_TEXT_MIN_LENGTH,
} from './review/review.constants';
export { ReviewErrors } from './review/review.errors';
/** Кто: уведомления UI `reviewReceived` и `reviewRewritten`. Зачем: события первой записи и замены текста отзыва. */
export { ReviewEvents } from './review/review.events';
/** Кто: stories и тесты бота. Зачем: направление отзывов и их снимки. */
export type { ReviewDirection, ReviewRole } from './review/review.state';
/** Кто: форма ввода отзыва и фильтр по роли адресата. Зачем: поле текста, схема роли. */
export { ReviewRoleSchema, ReviewTextSchema } from './review/review.state';
export type {
  RecipientReviewsGroup,
  ReviewFilter,
  ReviewSnapshot,
  ReviewsAboutFilter,
} from './review/review.types';
/** Кто: stories бота. Зачем: написать или перезаписать отзыв. */
export { CreateReviewUcDef } from './review/uc/create-review.uc';
/** Кто: stories бота. Зачем: мой отзыв адресату. */
export { GetMyReviewUcDef, type MyReview } from './review/uc/get-my-review.uc';
/** Кто: окна профиля и карточка студента. Зачем: отзывы о человеке в роли — по всем потокам или за один. */
export {
  ListReviewsAboutUcDef,
  type ReviewsAboutProjection,
} from './review/uc/list-reviews-about.uc';
/** Кто: модуль streams (карточка потока). Зачем: факты отзывов скоупа. */
export {
  ListScopeFactsUcDef,
  type ScopeFacts,
} from './review/uc/list-scope-facts.uc';
/** Кто: stories бота. Зачем: отзывы скоупов по адресатам. */
export {
  ListScopeReviewsUcDef,
  type ScopeReviewsProjection,
} from './review/uc/list-scope-reviews.uc';
export { REVIEW_WINDOW_DAYS } from './review-campaign/constants';
/** Кто: реализация ER в backend. Зачем: закрыть окно «ушёл» при возврате. */
export { CloseLeftCampaignErDef } from './review-campaign/er/close-left-campaign.er';
export { CreateStudentCampaignErDef } from './review-campaign/er/create-student-campaign.er';
/** Кто: сборка. Зачем: модулю отзывов — часы школы, в которые сверка закрывает истёкшие дела. */
export { ExpiryHours } from './review-campaign/expiry-hours';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализация. Зачем: прогнать открытие пропущенных окон (ARC-04: снаружи только через контракт). */
export { OpenMissedWindowsJobDef } from './review-campaign/job/open-missed-windows.job';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализация. Зачем: прогнать сверку задач по окнам отзывов (ARC-04: снаружи только через контракт). */
export { SyncReviewTasksJobDef } from './review-campaign/job/sync-review-tasks.job';
export { ReviewCampaignErrors } from './review-campaign/review-campaign.errors';
/** Кто: ER создания кампании, адаптеры. Зачем: событие открытия окна. */
export { ReviewCampaignEvents } from './review-campaign/review-campaign.events';
/** Кто: сборка. Зачем: чей круг и кого спрашивают — из этого id круга и строки спрошенного. */
export type { FateKey } from './review-campaign/student-fate.dqs';
/** Кто: stories бота. Зачем: адресаты автора в окне. */
export {
  GetCampaignRecipientsUcDef,
  type MyRecipientsView,
} from './review-campaign/uc/get-campaign-recipients.uc';
/** Кто: stories бота. Зачем: список «моих кампаний». */
export {
  GetMyCampaignsUcDef,
  type MyCampaignCard,
} from './review-campaign/uc/get-my-campaigns.uc';
/** Кто: экраны чтения отзывов. Зачем: повод отзыва в карточке. */
export {
  GetReviewOccasionsUcDef,
  type ReviewOccasions,
} from './review-campaign/uc/get-review-occasions.uc';
/** Кто: уведомление о закрытом окне (UI). Зачем: что у автора не написано к закрытию. */
export { GetWindowMissUcDef } from './review-campaign/uc/get-window-miss.uc';
/** Кто: уведомление о закрытом окне (UI). Зачем: кому оно — не написавшим. */
export { ListWindowMissersUcDef } from './review-campaign/uc/list-window-missers.uc';
/** Кто: `scripts/rounds-move.ts`. Зачем: перенесённое окно — тем же кругом, что и новое. */
export { ReviewRound } from './round/review-round';
/**
 * Кто: экраны окна, «Мои отзывы» и вклады «На мне» (UI), тесты сборки. Зачем:
 * отличить круг отзывов от чужих по поводу, назвать вопрос в `saveAnswer`,
 * сделать вклад на каждый вид задачи.
 */
export {
  REVIEW_QUESTION_CODE,
  REVIEW_ROUND_OCCASIONS,
  REVIEW_ROUND_TASK_KINDS,
} from './round/review-round.const';
export type { ReviewRoundRole } from './round/review-round.types';
/** Кто: карточка отзыва и экраны окна (UI). Зачем: поток, студент, исход и день учёбы — из `refs` круга, одним разбором. */
export { ReviewRoundRefs } from './round/review-round-refs';
/** Кто: экраны, где отзыв виден или посчитан (UI). Зачем: стоит ли отзыв, снят ли и когда, что было раньше — одним разбором. */
export { ReviewSaid } from './round/review-said';
export type { PastReview } from './round/review-said.types';
/** Кто: тесты сборки. Зачем: срок круга — тем же правилом, что у школы. */
export { RoundTerm } from './round/round-term';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализации. Зачем: прогнать задания кругов (ARC-04: снаружи только через контракт). */
export { CloseReturnedRoundsJobDef } from './round-mark/job/close-returned-rounds.job';
export { RemindLastDayJobDef } from './round-mark/job/remind-last-day.job';
export { TellNightRoundsJobDef } from './round-mark/job/tell-night-rounds.job';
/** Кто: тесты сборки и уведомления отзывов (UI). Зачем: о человеке сказали; последний день; круг закрылся без «Готово». */
export { RoundMarkEvents } from './round-mark/round-mark.events';
/** Кто: ввод отзыва и своего слова (UI). Зачем: исправить отправленный отзыв и дописать своё к отзывам о себе. */
export { OwnWordTextSchema } from './round-mark/round-mark.fields';
export { ReviseReviewUcDef } from './round-mark/uc/revise-review.uc';
export { SayOwnReviewWordUcDef } from './round-mark/uc/say-own-review-word.uc';
/** Кто: описание UI отзывов. Зачем: схемы данных экранов. */
export {
  type CampaignAuthorRole,
  CampaignAuthorRoleSchema,
  type CampaignContext,
  CampaignContextSchema,
  type StudentLeftBy,
  StudentLeftBySchema,
  type StudentOutcome,
  StudentOutcomeSchema,
} from './shared/campaign-fields';
