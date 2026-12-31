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
/** Кто: сборка. Зачем: модулю отзывов — часы школы, в которые сверка закрывает истёкшие дела. */
export { ExpiryHours } from './review-campaign/expiry-hours';
export { ReviewCampaignErrors } from './review-campaign/review-campaign.errors';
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
/** Кто: экраны отзывов (UI). Зачем: круг отзывов ли это — одним правилом с операциями. */
export { OwnRounds } from './round/own-rounds';
/** Кто: `scripts/rounds-move.ts`. Зачем: перенесённое окно — тем же кругом, что и новое. */
export { ReviewRound } from './round/review-round';
/**
 * Кто: экраны окна и вклады «На мне» (UI), тесты сборки. Зачем: назвать повод и
 * вопрос в `saveAnswer`, сделать вклад на каждый вид задачи.
 */
export {
  REVIEW_QUESTION_CODE,
  REVIEW_ROUND_OCCASIONS,
  REVIEW_ROUND_TASK_KINDS,
} from './round/review-round.const';
export type { ReviewRoundRole } from './round/review-round.types';
/** Кто: карточка отзыва и экраны окна (UI). Зачем: поток, студент, исход и день учёбы — из `refs` круга, одним разбором. */
export { ReviewRoundRefs } from './round/review-round-refs';
/** Кто: экраны, где отзыв виден или посчитан (UI). Зачем: стоит ли отзыв, его слова и дни — одним разбором. */
export { ReviewSaid } from './round/review-said';
/** Кто: тесты сборки. Зачем: срок круга — тем же правилом, что у школы. */
export { RoundTerm } from './round/round-term';
/** Кто: процесс «Отзывы» и тесты сборки. Зачем: круг открывают и закрывают реакции на судьбу студента. */
export { CloseLeftRoundErDef } from './round-mark/er/close-left-round.er';
export { OpenReviewRoundErDef } from './round-mark/er/open-review-round.er';
export { TellRoundErDef } from './round-mark/er/tell-round.er';
/** Кто: тесты сборки (`runners/assembly`) и Job-реализации. Зачем: прогнать задания кругов (ARC-04: снаружи только через контракт). */
export { CloseReturnedRoundsJobDef } from './round-mark/job/close-returned-rounds.job';
export { OpenMissedRoundsJobDef } from './round-mark/job/open-missed-rounds.job';
export { RemindLastDayJobDef } from './round-mark/job/remind-last-day.job';
export { TellMissedRoundsJobDef } from './round-mark/job/tell-missed-rounds.job';
export { TellNightRoundsJobDef } from './round-mark/job/tell-night-rounds.job';
/** Кто: тесты сборки и уведомления отзывов (UI). Зачем: о человеке сказали; последний день; круг закрылся, а отзыва нет. */
export { RoundMarkEvents } from './round-mark/round-mark.events';
/** Кто: ввод отзыва и своего слова (UI). Зачем: написать отзыв, отредактировать его и ответить на отзывы о себе. */
export { OwnWordTextSchema } from './round-mark/round-mark.fields';
/** Кто: паспорт агента. Зачем: отзывы из кругов polis — о человеке и за поток. */
export { ListPersonReviewsUcDef } from './round-mark/uc/list-person-reviews.uc';
export { ListStreamReviewsUcDef } from './round-mark/uc/list-stream-reviews.uc';
export { SayOwnReviewWordUcDef } from './round-mark/uc/say-own-review-word.uc';
export { WriteReviewUcDef } from './round-mark/uc/write-review.uc';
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
