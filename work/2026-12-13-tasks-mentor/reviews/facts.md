# Что есть сейчас — сверка по коду (2026-12-13)

Разведка комнаты моделирования (Explore, только чтение), `main` на `f60d9e9d8`. Пути от корня репо.

## Кандидат на снятие
- Job `inactivitySweep` — `platform/domain/src/stream/student/job/inactivity-sweep.job.ts:13`, `dailyAt 19:00 UTC` (00:00 Казахстан), emits `inactivityWarning`, `inactivityRemoveCandidate`; реализация `backend/stream/src/student/job/inactivity-sweep.job.ts:52-59` (ждущий итога пропускается).
- Пороги `platform/domain/src/stream/student/student.types.ts:5-9`: `WARN_AFTER_DAYS=5`, `REMOVE_AFTER_DAYS=7`, `NOTICE_EVERY_DAYS=2`; `dueNotices` — `student.ar.ts:1286`, `noticeDue` — `:1278`; цепочки студента и ментора независимы, повтор — каждые 2 дня **без конца**.
- Дни: `inactiveDays` (`:1270`) от `idleSince` = max(последняя активность — шаги не синхронизацией, действия занятий; `activeSince`), иначе `enrolledAt`.
- Маркеры `StudentState.notices` (`student.state.ts:50-61`, `F.service`): `{kind: inactivity_warn_student|inactivity_warn_mentor, sentAt}`, по виду — последний.
- Payload (`student.events.ts:126-149`): `inactivityWarning {studentId,userId,streamId,days}`, `inactivityRemoveCandidate {…,days,wasWarned}`.
- Сброс `notices = []`: `activate` (:622), `approve` (:641), `reinstate` (:693), `completeStep` (:904), `startSession` (:978), `continueSession` (:1060), `returnSession` (:1095). **Событий у `startSession`, `completeStep` (кроме последнего шага), `continueSession`, `returnSession` нет.**
- «Оставить» у ментора нет, решение не запоминается.
- `markAbandoned` (`uc/mark-abandoned.uc.ts`): `{streamId,studentId,cause: inactivity|by_mentor}`, ментор или админ (`student.policy.ts:74`), ошибки `NOT_FOUND`, `Stream.NOT_FOUND`, `NOT_STUDYING`; вызывают экраны `removeCandidate` и `studentOutcome`.
- Экран `removeCandidate` (`platform/ui/src/streams/manage-stream/remove-candidate.screen.ts:31`): params `{streamId,studentId}`; reads `GetStream`, `GetStudentInactivity` (`allowAll`), `GetUsersByIds`; `markAbandoned` (confirm), `toStream`; catches `NOT_STUDYING`.
- `candidateNotice` — получатели `ListStreamMentorsUcDef`, ссылка на `removeCandidate`, кнопок нет.

## Выход студента
- `drop` — только на `streamCard` (`platform/ui/src/streams/view-stream/stream-card.screen.ts:166-178`), confirm → `streamLeft`; видимость `frontend/streams/logic/src/view-stream/stream-card.scode.ts:150` — своя запись `inProgress`. **Условия «после 5 дней бездействия» нет.** В хабе `learning` кнопки ухода нет.
- `dropStudent` — `isSelf`, из `enrolled|active` (`student.ar.ts:117`); ушедший сам → ментору `studentLeft`; снятый → студенту `studentRemoved` (`abandonment-recipients.dqs.ts:29-35`).
- `studyStalled` (`manage-stream/study-stalled.notification.ts:17`) — на `inactivityWarning`, ссылка на `streamCard`, кнопок нет.

## Заявка в идущий поток
- События `requested`, `requestApproved`, `requestDeclined {reason}` (`student.events.ts`).
- `approveEnrollmentRequest`, `declineEnrollmentRequest` (+`reason`, `DeclineReasonVo`): политика `canDecideRequest` — **только ментор** (`student.policy.ts:78`); ошибки `REQUEST_NOT_PENDING` («Заявка уже рассмотрена»), `ENROLLMENT_CLOSED`, `NO_STEPS`, `NOT_FOUND`.
- Точечного чтения заявки со статусом нет: `listEnrollmentRequests` — только ждущие; `getStudentProgress` (`allowAll`) отдаёт `status`, включая `requested`/`declined`.
- `enrollmentRequested` — действие `approve` с `reply`, catches `REQUEST_NOT_PENDING`; отклонить — по ссылке (нужна причина). Напоминания нет.

## Ждёт итога
- `programFinished {studentId,userId,streamId}` — студент сам отметил последний шаг; уведомление ментору со ссылкой на `studyProgress`, без действий.
- `StudentProgressDqs.awaitsOutcome()` (`platform/domain/src/stream/student-progress.dqs.ts:111`) — состояние (учится, все шаги снимка пройдены, в т. ч. синхронизацией).
- Экран `studentOutcome` / сторис `setStudentOutcome` (`platform/ui/src/mentoring/set-student-outcome/`): три исхода (`completeStudent`) и «⛔ Снять с учёбы»; `completeStudent` — ментор или админ.
- Ждущих видно: карточка студента, `studyProgress`, сводка потока, профиль. Задач и напоминаний нет.

## Окно отзывов (`peer-review`, `stream_fate`)
- ER `createStudentCampaign` на `student.completed`, `student.abandoned` (`platform/domain/src/peer-review/review-campaign/er/create-student-campaign.er.ts`) → `ReviewCampaignEvents.created {campaignId,context,scopeId,subjectId,mentorId,subjectOutcome}`.
- Окно `REVIEW_WINDOW_DAYS.streamFate = 7` (`review-campaign/constants.ts`), `expiresAt`; **события истечения нет, Job нет**. Возврат студента закрывает окно «ушёл» сдвигом `expiresAt` (`closeLeftCampaign`), без события.
- `ReviewEvents.created {reviewId,campaignId,authorId,recipientId,direction}` — только первая запись. Ментор пишет только субъекту (`review/review.rules.ts:42`).
- `mentorInvited` → экран `reviewCampaign` (params `{campaignId}`); ввод — `reviewInput` («Его увидят адресат и участники потока», `platform/ui/src/peer-review/write-reviews/review-input.screen.ts:129`).
- Чтения: `getMyReview {campaignId,recipientId}` → `{found,text?}`; `getMyCampaigns` → живые кампании с `myRole`, `expiresAt`, `daysLeft`, `progress`.

## Модуль задач
- Виды: `stream.groupJoinRequest`, `stream.groupOutsider` (`platform/domain/src/stream/stream-tasks.const.ts`), `questionnaire.complete` — три.
- `TaskState` (`task/task/task.state.ts:56`); UC `openTasks`, `closeTasks`, `syncTasks {kind, items[]:{key,refs,executorIds[],since?}}` (лишние — `cancelled`), `listMyTasks`. Событий модуля задач нет.
- Экран `myTasks` (`platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts:273`): params `{page?, decidedKind?, decidedKey?, alreadyDecided?}`; `data.card` — 4 варианта, `data.decided` — 2; код — `frontend/tasks/logic/src/view-my-tasks/my-tasks.scode.ts` (`DECIDABLE` :50, `KINDS` :56, `decide()` :97 — обход DISC-OS-41, `settled()` :326). Карточки-кирпича владельца нет.

## Ментор потока
- Один: `StreamState.mentorId` — скаляр (`platform/domain/src/stream/stream/stream.state.ts:39`); `listStreamMentors` — 0–1. Дело ментора — один исполнитель. Админ снимает и ставит итог, но не решает заявки и не возвращает (`student.policy.ts:78`, `:82`).
