<!-- dmg-core docs gen — не править -->

# Отзывы

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: UI-модуль (`uiModule`) · id: `openSchoolUi/peer-review`

Отзывы студентов и менторов: написание и чтение отзывов, задачи отзывов в «Моих задачах».

Код: `platform/ui/src/peer-review/peer-review.ui-module.ts`

## Состав

| Вид | Узлов |
|---|---|
| Сторис | 4 |
| Экран | 5 |
| Уведомление | 3 |
| Действие экрана | 13 |
| Вклад | 2 |
| Вариант вклада | 2 |

## Сторис

| Узел | Описание | Свойства |
|---|---|---|
| [Отзывы потока](readScopeReviews.md) `readScopeReviews` | Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку. | hint: Узнай, что участники потока пишут друг о друге; callers: user; goal: чтобы увидеть, как участники потока оценивают учёбу и друг друга; start: openSchoolUi/peer-review/scopeReviews |
| [Отзывы после потока](writeFateReviews.md) `writeFateReviews` | Студент, чья учёба в потоке закончилась, пишет отзывы ментору и тем, кто учился рядом: окно отзывов, адресат, ввод; текст можно переписать. | hint: Напиши отзывы, пока окно открыто; callers: user; goal: чтобы ментор, соученики и школа узнали, что было полезно и что мешало; start: openSchoolUi/peer-review/reviewCampaign |
| [Отзыв о подопечном](writeMenteeReview.md) `writeMenteeReview` | Ментор пишет отзыв о подопечном, чья учёба в потоке закончилась: сразу ввод отзыва, пока окно отзывов открыто; текст можно переписать. | hint: Напиши отзыв о подопечном, пока окно открыто; callers: user; goal: чтобы подопечный и все в школе знали, что у него получалось и над чем стоит поработать; start: openSchoolUi/peer-review/reviewInput |
| [Отзывы](writeReviews.md) `writeReviews` | Автор окна судьбы студента пишет отзывы адресатам: хаб кампаний, список адресатов, ввод текста и справка. | hint: Расскажи о менторе и одногруппниках, пока открыто окно отзывов; callers: user; goal: чтобы поделиться отзывом и помочь школе стать лучше; start: openSchoolUi/peer-review/reviewHub |

## Экран

| Узел | Описание | Свойства |
|---|---|---|
| [Окно отзывов](reviewCampaign.md) `reviewCampaign` | Кампания отзывов: прогресс автора и список адресатов, о ком можно написать. | hint: Выбери, о ком расскажешь, пока окно открыто; examples: student, unnamed, dropped, neverStarted, mentor, mentorDropped, stopped, neverStartedStopped, mentorStopped, closed, missing |
| [Как писать отзыв](reviewGuide.md) `reviewGuide` | Справка по отзыву: что и как писать. Действий нет. | hint: Короткие принципы честного и полезного отзыва; examples: default |
| [💬 Мои отзывы](reviewHub.md) `reviewHub` | Открытые окна отзывов автора: карточка на кампанию с прогрессом, листание страницами. | hint: Выбери окно и напиши отзыв, пока оно открыто; examples: empty, student, completed, mixed, stopped, unnamedSubject, paged |
| [Отзыв](reviewInput.md) `reviewInput` | Ввод отзыва адресату в окне кампании, в том числе перезапись прежнего текста. | hint: Напиши отзыв — его видят все в школе, с твоим именем; primary: write; examples: toPeer, toMentorCompleted, toMentorDropped, toMentorNeverStarted, mentorToStudent, rewrite, rewriteUnnamed, rewriteLong, closed, missing, noRecipient |
| [💬 Отзывы потока](scopeReviews.md) `scopeReviews` | Отзывы потока по одному: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, листание. | hint: Прочитай, что участники потока написали друг о друге; examples: empty, toMentor, toClassmate, toStudent, unknownNames, longest |

## Уведомление

| Узел | Описание | Свойства |
|---|---|---|
| [Новый отзыв](reviewReceived.md) `reviewReceived` | Адресату сообщают, что о нём написали отзыв: автор и его роль; ссылка открывает карточку этого отзыва. | examples: classmate, student, mentor, noName |
| [Отзыв переписан](reviewRewritten.md) `reviewRewritten` | Адресату сообщают, что автор заменил текст отзыва о нём: автор и его роль; ссылка открывает карточку этого отзыва с новым текстом. | examples: classmate, mentor, noName |
| [Окно отзывов закрылось](reviewWindowClosed.md) `reviewWindowClosed` | Ментору или студенту, который не написал все свои отзывы, сообщают, что окно отзывов по потоку закрылось и в какой день: ментору — что отзыв о подопечном не написан, студенту — что отзыв ментору не написан или сколько написано из скольких. Написавшему всё сообщения нет; кнопок нет. | examples: subjectMentor, subjectSome, mentor, long, noTitle |

## Вклад

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mentorReviewTask"></a>Отзыв о подопечном `openSchoolUi/peer-review/mentorReviewTask` | Задача «Моих задач»: учёба подопечного в потоке закончилась, окно отзывов открыто — ментору написать отзыв о нём. | key: peer-review.mentorReview; data: { campaignId: string (uuid), subjectId: string (uuid), name: string, streamTitle: string, ending: "advanced" \| "not_advanced" \| "unfinished" \| "self" \| "stopped", daysLeft: integer } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Мои кампании отзывов](../../open-school/peer-review/getMyCampaigns.md), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль) |
| <a id="subjectReviewsTask"></a>Отзывы после потока `openSchoolUi/peer-review/subjectReviewsTask` | Задача «Моих задач»: учёба студента в потоке закончилась, окно отзывов открыто — написать отзывы ментору и тем, кто учился рядом. | key: peer-review.subjectReviews; data: { campaignId: string (uuid), streamTitle: string, ending: "advanced" \| "not_advanced" \| "unfinished" \| "self" \| "stopped", done: integer, total: integer, daysLeft: integer } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Мои кампании отзывов](../../open-school/peer-review/getMyCampaigns.md), [Поток](../../open-school/stream/getStream.md) |

## Вариант вклада

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mentorReviewTask/write"></a>✍️ Написать отзыв `openSchoolUi/peer-review/mentorReviewTask/write` | Открывает ввод отзыва подопечному в этом окне (сторис `writeMenteeReview`); после записи — назад в «Мои задачи», задачи нет. | hint: Написать отзыв о подопечном; kind: go; effect: откроется ввод отзыва; пока окно открыто, текст можно переписать | → Ведёт на экран: [Отзыв](reviewInput.md) |
| <a id="subjectReviewsTask/write"></a>✍️ Написать отзыв `openSchoolUi/peer-review/subjectReviewsTask/write` | Открывает окно отзывов (сторис `writeFateReviews`): кому можно написать и сколько уже написано; после записи — назад в окно с заметкой. | hint: Выбрать, кому написать отзыв; kind: go; effect: откроется окно отзывов этого потока | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
